import {randomUUID} from 'node:crypto'
import {Listing, Order, Donation, User, MediaAsset} from '../models/index.js'
import {asyncHandler, HttpError} from '../utils/errors.js'
import {fail} from '../utils/validate.js'
import {dateAsDate, dateComparison, effectiveExpiryDate, getManualDates, hasDateMismatch, normalizeDate} from '../utils/listingDates.js'
import {deleteImage} from '../services/cloudinary.js'

const id = () => `L${randomUUID().replace(/-/g, '')}`
const allowedFields = ['name', 'desc', 'cat', 'unit', 'qty', 'price', 'orig', 'mfg', 'exp', 'type', 'donate', 'thr', 'productImages', 'foodConditionImage', 'labelImage', 'manualDates', 'labelData', 'allergens', 'store', 'handled', 'clean', 'pick']
const categories = ['Bakery', 'Meals', 'Vegetables', 'Fruits', 'Packaged', 'Organic Scraps']
const copyFields = (source, target = {}) => {
  allowedFields.forEach(key => {if (source[key] !== undefined) target[key] = source[key]})
  return target
}

function validateListing(data) {
  fail(typeof data.name === 'string' && data.name.trim().length > 0, 'Product name is required')
  fail(categories.includes(data.cat), 'Choose a valid product category')
  fail(['sale', 'donation', 'compost'].includes(data.type), 'Choose sale, donation, or compost collection')
  fail(Number.isInteger(Number(data.qty)) && Number(data.qty) >= 1, 'Quantity must be a whole number of at least 1')
  const manualDates = getManualDates(data)
  const expiry = effectiveExpiryDate(manualDates)
  fail(expiry, 'Expiry, best-before, or use-by date is required')
  fail(data.cat === 'Organic Scraps' || manualDates.manufacturingDate, 'Manufacturing date is required')
  fail(!manualDates.manufacturingDate || manualDates.manufacturingDate <= new Date().toISOString().slice(0, 10), 'Manufacturing date cannot be in the future')
  fail(!manualDates.manufacturingDate || !expiry || manualDates.manufacturingDate <= expiry, 'Manufacturing date must not be after the expiry date')
  data.manualDates = manualDates
  data.mfg = manualDates.manufacturingDate
  data.exp = expiry
  const compost = data.cat === 'Organic Scraps' || expiry < new Date().toISOString().slice(0, 10)
  data.dest = compost ? 'compost' : 'human'
  if (compost) data.type = 'compost'
  else fail(data.type !== 'compost', 'Compost collection type requires a compost route')
  if (!compost && data.type !== 'donation') {
    fail(Number(data.orig) > 0 && Number(data.price) > 0 && Number(data.price) < Number(data.orig), 'Surplus price must be above 0 and below the original price')
    if (data.donate) fail(Number.isInteger(Number(data.thr)) && Number(data.thr) >= 0 && Number(data.thr) <= Number(data.qty), 'Donation threshold must be between 0 and the quantity')
  }
}

const dateDocument = dates => Object.fromEntries(
  Object.entries(dates).map(([key, value]) => [key, dateAsDate(value) || null])
)

function validateImageRef(value) {
  fail(value && typeof value.url === 'string' && value.url.startsWith('https://')
    && typeof value.publicId === 'string' && value.publicId.length <= 255, 'Uploaded image reference is invalid. Upload the image again.')
  return {url: value.url, publicId: value.publicId}
}

async function findOwnedAssets(bizId, kind, references, existingReferences = []) {
  const refs = references.map(validateImageRef)
  fail(new Set(refs.map(ref => ref.publicId)).size === refs.length, 'An image was selected more than once.')
  const existing = new Map(existingReferences.map(ref => [ref.publicId, ref]))
  const newRefs = refs.filter(ref => !existing.has(ref.publicId))
  for (const ref of refs) {
    if (existing.has(ref.publicId)) fail(existing.get(ref.publicId).url === ref.url, 'An existing image URL cannot be changed.')
  }
  const assets = newRefs.length ? await MediaAsset.find({bizId, kind, publicId: {$in: newRefs.map(ref => ref.publicId)}}) : []
  fail(assets.length === newRefs.length, 'One or more uploaded images do not belong to this business. Upload them again.')
  const byId = new Map(assets.map(asset => [asset.publicId, asset]))
  for (const ref of newRefs) {
    const asset = byId.get(ref.publicId)
    fail(asset.url === ref.url && asset.kind === kind, 'An uploaded image does not match this listing image field.')
  }
  return {refs, assets}
}

function editableLabelData(source = {}, edits = {}) {
  const result = {...source}
  const strings = ['productName', 'batchNumber', 'storageInstructions', 'netWeight']
  for (const key of strings) {
    if (edits[key] !== undefined) result[key] = typeof edits[key] === 'string' ? edits[key].trim().slice(0, 4000) : ''
  }
  if (edits.ingredients !== undefined) {
    fail(Array.isArray(edits.ingredients), 'Label ingredients must be a list of text values')
    result.ingredients = edits.ingredients.filter(item => typeof item === 'string').map(item => item.trim().slice(0, 500)).filter(Boolean).slice(0, 100)
  }
  for (const key of ['manufacturingDate', 'expiryDate', 'bestBeforeDate', 'useByDate']) {
    if (edits[key] !== undefined) result[key] = dateAsDate(edits[key]) || null
    else if (result[key]) result[key] = dateAsDate(result[key]) || null
  }
  return result
}

function containsLabelData(data = {}) {
  return ['productName', 'batchNumber', 'storageInstructions', 'netWeight', 'extractedText']
    .some(key => typeof data[key] === 'string' && data[key].trim())
    || Array.isArray(data.ingredients) && data.ingredients.length > 0
    || ['manufacturingDate', 'expiryDate', 'bestBeforeDate', 'useByDate'].some(key => !!data[key])
}

function distributionReviewReasons(inspection, verification, labelData, labelImage, reviewed = false) {
  const reasons = []
  const conditionNeedsReview = inspection && (
    inspection.analysisStatus !== 'completed'
    || inspection.moldDetected
    || inspection.visibleContamination
    || inspection.riskLevel === 'High'
  )
  const labelNeedsReview = labelImage && (
    labelData?.ocrStatus !== 'completed' || labelData?.interpretationStatus !== 'completed'
  )
  if (!reviewed && conditionNeedsReview) reasons.push('food_condition')
  if (!reviewed && labelNeedsReview) reasons.push('label_analysis')
  if (hasDateMismatch(verification) && !verification.manuallyConfirmed) reasons.push('date_verification')
  return reasons
}

function sameDates(left, right) {
  const leftManual = getManualDates(left), rightManual = getManualDates(right)
  const manualSame = Object.keys(leftManual).every(key => leftManual[key] === rightManual[key])
  const labelSame = ['manufacturingDate', 'expiryDate', 'bestBeforeDate', 'useByDate'].every(key =>
    normalizeDate(left.labelData?.[key]) === normalizeDate(right.labelData?.[key])
    && (left.labelData?.dateEvidence?.[key]?.rawText || '') === (right.labelData?.dateEvidence?.[key]?.rawText || '')
  )
  return manualSame && labelSame
}

async function listingMediaFields(data, user, existing) {
  const currentImages = existing?.productImages?.map(image => image.toObject ? image.toObject() : image) || []
  const productInput = data.productImages === undefined ? currentImages : data.productImages
  fail(Array.isArray(productInput) && productInput.length <= 6, 'Add no more than 6 product display images.')
  const product = await findOwnedAssets(user.id, 'product', productInput, currentImages)
  const conditionInput = data.foodConditionImage === undefined ? existing?.foodConditionImage : data.foodConditionImage
  const labelInput = data.labelImage === undefined ? existing?.labelImage : data.labelImage
  const condition = conditionInput ? await findOwnedAssets(user.id, 'condition', [conditionInput], existing?.foodConditionImage ? [existing.foodConditionImage] : []) : {refs: [], assets: []}
  const label = labelInput ? await findOwnedAssets(user.id, 'label', [labelInput], existing?.labelImage ? [existing.labelImage] : []) : {refs: [], assets: []}
  const conditionAsset = condition.assets[0]
  const labelAsset = label.assets[0]
  const existingLabelUnchanged = !!existing?.labelImage
    && label.refs[0]?.publicId === existing.labelImage.publicId
  const labelSource = labelAsset?.labelData || (existingLabelUnchanged ? existing.labelData : {})
  const candidateLabelData = editableLabelData(labelSource || {}, data.labelData || {})
  const labelData = labelAsset || existingLabelUnchanged || containsLabelData(candidateLabelData) ? candidateLabelData : null
  return {
    productImages: product.refs,
    foodConditionImage: condition.refs[0] || null,
    labelImage: label.refs[0] || null,
    aiInspection: conditionAsset?.aiInspection
      || (condition.refs[0]?.publicId === existing?.foodConditionImage?.publicId ? existing?.aiInspection : null),
    labelData,
    assets: [...product.assets, ...condition.assets, ...label.assets]
  }
}

async function attachMediaAssets(assets) {
  if (assets.length) await MediaAsset.deleteMany({_id: {$in: assets.map(asset => asset._id)}})
}

export const listListings = asyncHandler(async (req, res) => {
  const rows = await Listing.find({status: {$ne: 'deleted'}}).sort({createdAt: -1})
  res.json({items: rows})
})

export const createListing = asyncHandler(async (req, res) => {
  const data = copyFields(req.body)
  const media = await listingMediaFields(data, req.user)
  Object.assign(data, media)
  validateListing(data)
  const verification = dateComparison(data.manualDates, data.labelData || {}, req.body.confirmDateReview === true)
  const reviewReasons = data.dest === 'compost' ? [] : distributionReviewReasons(data.aiInspection, verification, data.labelData, data.labelImage)
  const distributionBlocked = reviewReasons.length > 0
  const foodReview = {status: distributionBlocked ? 'pending' : 'not_required', reasons: reviewReasons}
  const user = req.user
  const listingData = {...data}
  delete listingData.mfg
  delete listingData.exp
  const row = await Listing.create({
    ...listingData, id: id(), bizId: user.id, biz: user.name, bizAddress: user.profile.address,
    manualDates: dateDocument(data.manualDates),
    dateVerification: verification,
    foodReview,
    distributionBlocked,
    dist: 0, pick: user.profile.pick || '4 PM – 7 PM', status: 'active',
    ...(data.dest === 'compost' ? {compostStatus: 'available'} : {})
  })
  await attachMediaAssets(media.assets)
  res.status(201).json({item: row})
})

export const updateListing = asyncHandler(async (req, res) => {
  const row = await Listing.findOne({id: req.params.id, bizId: req.user.id, status: {$ne: 'deleted'}})
  if (!row) throw new HttpError(404, 'Listing not found')
  const data = copyFields(req.body, row.toObject())
  const media = await listingMediaFields(data, req.user, row)
  Object.assign(data, media)
  const previousPublicIds = [
    ...(row.productImages || []).map(image => image.publicId),
    row.foodConditionImage?.publicId,
    row.labelImage?.publicId
  ].filter(Boolean)
  const [orders, donations] = await Promise.all([
    Order.find({lid: row.id, status: {$nin: ['cancelled']}}),
    Donation.find({lid: row.id, status: {$nin: ['rejected']}})
  ])
  const minimum = [...orders, ...donations].reduce((sum, item) => sum + Number(item.q || 0), 0)
  fail(Number(data.qty) >= minimum, 'Quantity cannot be below the amount already ordered or donated')
  validateListing(data)
  const previousReviewValid = row.foodReview?.status === 'approved'
    && row.foodConditionImage?.publicId === media.foodConditionImage?.publicId
    && row.labelImage?.publicId === media.labelImage?.publicId
  const confirmationStillValid = row.dateVerification?.manuallyConfirmed && sameDates(row, data)
  const verification = dateComparison(data.manualDates, data.labelData || {}, req.body.confirmDateReview === true || confirmationStillValid)
  const currentReviewReasons = data.dest === 'compost' ? [] : distributionReviewReasons(data.aiInspection, verification, data.labelData, data.labelImage, previousReviewValid)
  if (data.dest !== 'compost' && row.foodReview?.status === 'pending' && row.foodReview.reasons?.includes('food_condition')) {
    currentReviewReasons.push('food_condition')
  }
  const reviewReasons = [...new Set(currentReviewReasons)]
  const distributionBlocked = reviewReasons.length > 0
  const previousCompostStatus = row.compostStatus || 'available'
  fail(!(row.dest === 'compost' && data.dest !== 'compost' && previousCompostStatus !== 'available'), 'A claimed or completed compost collection cannot be rerouted')
  fail(!(row.dest === 'compost' && ['claimed', 'scheduled'].includes(previousCompostStatus) && Number(data.qty) !== Number(row.qty)), 'Quantity cannot change while a compost collection is in progress')
  const updateFields = copyFields(req.body)
  delete updateFields.mfg
  delete updateFields.exp
  Object.assign(row, updateFields, {
    productImages: media.productImages,
    foodConditionImage: media.foodConditionImage,
    labelImage: media.labelImage,
    aiInspection: media.aiInspection,
    labelData: media.labelData,
    manualDates: dateDocument(data.manualDates),
    dateVerification: verification,
    foodReview: distributionBlocked ? {status: 'pending', reasons: reviewReasons} : previousReviewValid ? row.foodReview : {status: 'not_required', reasons: []},
    distributionBlocked,
    mfg: undefined,
    exp: undefined,
    dest: data.dest,
    type: data.type,
    compostStatus: data.dest === 'compost' ? (row.dest === 'compost' ? previousCompostStatus : 'available') : undefined,
    compostOrgId: data.dest === 'compost' ? row.compostOrgId : undefined,
    compostOrg: data.dest === 'compost' ? row.compostOrg : undefined,
    compostSlot: data.dest === 'compost' ? row.compostSlot : undefined
  })
  await row.save()
  await attachMediaAssets(media.assets)
  const retainedPublicIds = new Set([
    ...media.productImages.map(image => image.publicId),
    media.foodConditionImage?.publicId,
    media.labelImage?.publicId
  ].filter(Boolean))
  const cleanupWarnings = []
  for (const publicId of previousPublicIds.filter(value => !retainedPublicIds.has(value))) {
    try { await deleteImage(publicId) }
    catch (error) {
      console.error('Cloudinary could not remove a replaced listing image:', error.message)
      cleanupWarnings.push('A removed image could not be deleted from Cloudinary; it is no longer attached to this listing.')
    }
  }
  res.json({item: row, cleanupWarnings: [...new Set(cleanupWarnings)]})
})

export const approveListingReview = asyncHandler(async (req, res) => {
  const row = await Listing.findOne({id: req.params.id, bizId: req.user.id, status: {$ne: 'deleted'}})
  if (!row) throw new HttpError(404, 'Listing not found')
  fail(row.distributionBlocked === true && row.foodReview?.status === 'pending', 'This listing does not need a manual review.')
  const expiry = effectiveExpiryDate(getManualDates(row))
  fail(row.dest !== 'compost' && row.cat !== 'Organic Scraps' && (!expiry || expiry >= new Date().toISOString().slice(0, 10)), 'Compost or expired listings cannot be approved for distribution.')
  const note = String(req.body.note || '').trim()
  fail(note.length >= 8, 'Add a brief note describing the manual food and date review.')
  const now = new Date()
  row.distributionBlocked = false
  row.foodReview = {status: 'approved', reasons: [], reviewedBy: req.user.id, reviewedAt: now, note}
  if (row.dateVerification) {
    row.dateVerification.manuallyConfirmed = true
    row.dateVerification.verifiedAt = now
    row.dateVerification.overallStatus = 'manually_verified'
  }
  await row.save()
  res.json({item: row})
})

export const deleteListing = asyncHandler(async (req, res) => {
  const row = await Listing.findOne({id: req.params.id, bizId: req.user.id})
  if (!row) throw new HttpError(404, 'Listing not found')
  const [order, donation] = await Promise.all([
    Order.exists({lid: row.id, status: {$in: ['reserved', 'confirmed', 'ready', 'out for delivery']}}),
    Donation.exists({lid: row.id, status: {$in: ['offered', 'accepted', 'scheduled']}})
  ])
  fail(!order && !donation, 'Finish or cancel active orders and donations before deleting this listing')
  fail(!['claimed', 'scheduled'].includes(row.compostStatus), 'A compost collection is in progress and cannot be deleted')
  row.status = 'deleted'
  await row.save()
  res.json({item: row})
})

export const setListingStatus = asyncHandler(async (req, res) => {
  fail(['active', 'paused'].includes(req.body.status), 'Status must be active or paused')
  const row = await Listing.findOneAndUpdate({id: req.params.id, bizId: req.user.id, status: {$ne: 'deleted'}}, {$set: {status: req.body.status}}, {new: true})
  if (!row) throw new HttpError(404, 'Listing not found')
  res.json({item: row})
})

export const toggleFavorite = asyncHandler(async (req, res) => {
  const user = await User.findOne({id: req.user.id})
  const favorites = new Set(user.profile.favs || [])
  favorites.has(req.params.id) ? favorites.delete(req.params.id) : favorites.add(req.params.id)
  user.profile = {...user.profile, favs: [...favorites]}
  await user.save()
  res.json({favorites: user.profile.favs})
})