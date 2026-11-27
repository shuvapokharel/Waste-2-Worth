import {MediaAsset} from '../models/index.js'
import {asyncHandler} from '../utils/errors.js'
import {fail} from '../utils/validate.js'
import {deleteImage, uploadImage} from '../services/cloudinary.js'
import {analyzeFoodCondition, interpretLabel} from '../services/gemini.js'
import {extractLabelText} from '../services/paddleOcr.js'
import {validateImageBuffer} from '../middleware/listingUpload.js'

const imageRef = asset => ({url: asset.url, publicId: asset.publicId})

async function cleanupUploadedAsset(bizId, publicId) {
  try { await deleteImage(publicId) }
  catch (error) { console.error('Cloudinary cleanup failed after listing media error:', error.message) }
  try { await MediaAsset.deleteOne({bizId, publicId}) }
  catch (error) { console.error('Temporary listing media cleanup failed:', error.message) }
}

async function saveAsset(user, kind, file) {
  validateImageBuffer(file)
  const uploaded = await uploadImage(file.buffer, file.mimetype, user.id)
  try {
    return await MediaAsset.create({
      id: `M${uploaded.publicId.split('/').pop()}`,
      bizId: user.id,
      kind,
      ...uploaded
    })
  } catch (error) {
    await cleanupUploadedAsset(user.id, uploaded.publicId)
    throw error
  }
}

export const uploadProductImages = asyncHandler(async (req, res) => {
  fail(Array.isArray(req.files) && req.files.length > 0, 'Choose at least one product display image.')
  const items = []
  try {
    for (const file of req.files) {
      const asset = await saveAsset(req.user, 'product', file)
      items.push(imageRef(asset))
    }
  } catch (error) {
    await Promise.all(items.map(item => cleanupUploadedAsset(req.user.id, item.publicId)))
    throw error
  }
  res.status(201).json({items})
})

export const uploadFoodConditionImage = asyncHandler(async (req, res) => {
  validateImageBuffer(req.file)
  const inspection = await analyzeFoodCondition(req.file.buffer, req.file.mimetype)
  const asset = await saveAsset(req.user, 'condition', req.file)
  try {
    asset.aiInspection = inspection
    await asset.save()
  } catch (error) {
    await cleanupUploadedAsset(req.user.id, asset.publicId)
    throw error
  }
  res.status(201).json({image: imageRef(asset), aiInspection: inspection})
})

export const uploadProductLabelImage = asyncHandler(async (req, res) => {
  validateImageBuffer(req.file)
  const asset = await saveAsset(req.user, 'label', req.file)
  try {
    const ocr = await extractLabelText(req.file.buffer, req.file.mimetype)
    const interpreted = ocr.text ? await interpretLabel(ocr.text) : {
      extractedText: '',
      productName: '',
      ingredients: [],
      dateEvidence: {},
      interpretationStatus: ocr.status === 'unavailable' ? 'unavailable' : 'not_run'
    }
    const labelData = {
      productName: interpreted.productName || '',
      ingredients: interpreted.ingredients || [],
      manufacturingDate: interpreted.manufacturingDate || '',
      expiryDate: interpreted.expiryDate || '',
      bestBeforeDate: interpreted.bestBeforeDate || '',
      useByDate: interpreted.useByDate || '',
      batchNumber: interpreted.batchNumber || '',
      storageInstructions: interpreted.storageInstructions || '',
      netWeight: interpreted.netWeight || '',
      extractedText: ocr.text,
      dateEvidence: interpreted.dateEvidence || {},
      ocrStatus: ocr.status,
      ocrMessage: ocr.message || '',
      interpretationStatus: interpreted.interpretationStatus || 'not_run',
      interpretationMessage: interpreted.interpretationMessage || (interpreted.interpretationStatus === 'unavailable'
        ? 'Gemini is not configured. Interpret and verify label information manually.'
        : '')
    }
    asset.labelData = labelData
    await asset.save()
    res.status(201).json({image: imageRef(asset), labelData})
  } catch (error) {
    await cleanupUploadedAsset(req.user.id, asset.publicId)
    throw error
  }
})

export const deletePendingMedia = asyncHandler(async (req, res) => {
  const publicIds = [...new Set(Array.isArray(req.body.publicIds) ? req.body.publicIds.filter(value => typeof value === 'string') : [])]
  fail(publicIds.length > 0 && publicIds.length <= 12, 'Choose one or more uploaded images to remove.')
  const assets = await MediaAsset.find({bizId: req.user.id, publicId: {$in: publicIds}})
  fail(assets.length === publicIds.length, 'One or more images do not belong to this business.')
  for (const asset of assets) await deleteImage(asset.publicId)
  await MediaAsset.deleteMany({bizId: req.user.id, publicId: {$in: publicIds}})
  res.json({deleted: publicIds})
})
