import {randomInt, randomUUID} from 'node:crypto'
import {Donation, Listing, User, Order} from '../models/index.js'
import {asyncHandler, HttpError} from '../utils/errors.js'
import {fail} from '../utils/validate.js'
import {notify} from '../utils/notifications.js'
import {effectiveExpiryDate, getManualDates} from '../utils/listingDates.js'

const id = () => `D${randomUUID().replace(/-/g, '')}`
const code = () => String(randomInt(1000, 10000))
const expired = listing => {
  const expiry = effectiveExpiryDate(getManualDates(listing))
  return expiry && expiry < new Date().toISOString().slice(0, 10)
}
const nonDistributable = listing => !listing || listing.distributionBlocked || listing.dest === 'compost'
  || listing.cat === 'Organic Scraps' || expired(listing)

function matches(org, donation) {
  const profile = org?.profile || {}
  if (org?.role !== 'org' || profile.type === 'Compost Facility' || donation.dest === 'compost' || !profile.cats?.includes(donation.cat)) return false
  if (donation.src !== 'fresh' || profile.type === 'Animal Shelter' && !['Fruits', 'Vegetables'].includes(donation.cat)) return false
  return true
}

export const listDonations = asyncHandler(async (req, res) => {
  if (req.user.role === 'org' && req.user.profile.type === 'Compost Facility') return res.json({items: []})
  const query = req.user.role === 'business'
    ? {bizId: req.user.id, dest: {$ne: 'compost'}}
    : {$or: [{orgId: req.user.id, dest: {$ne: 'compost'}}, {status: 'offered', dest: {$ne: 'compost'}}]}
  const items = await Donation.find(query).sort({createdAt: -1})
  const listings = await Listing.find({}, 'id distributionBlocked dest cat manualDates mfg exp')
  const blockedListingIds = new Set(listings.filter(nonDistributable).map(listing => listing.id))
  const result = req.user.role === 'org' ? items.filter(x =>
    (x.orgId === req.user.id || matches(req.user, x)) && !(x.status === 'offered' && blockedListingIds.has(x.lid))
  ) : items
  res.json({items: result})
})

export const createDonation = asyncHandler(async (req, res) => {
  const listing = await Listing.findOne({id: req.body.lid, bizId: req.user.id, status: {$ne: 'deleted'}})
  if (!listing) throw new HttpError(404, 'You can only donate your own listings')
  fail(!listing.distributionBlocked, 'This listing is held for manual food or date review and cannot be distributed yet')
  fail(listing.dest !== 'compost' && listing.cat !== 'Organic Scraps' && !expired(listing), 'Compost listings use the collection workflow, not donations')
  const q = Number(req.body.q)
  fail(Number.isInteger(q) && q >= 1, 'Enter a quantity of at least 1')
  const [orders, donations] = await Promise.all([
    Order.find({lid: listing.id, status: {$nin: ['cancelled']}}),
    Donation.find({lid: listing.id, status: {$nin: ['rejected']}})
  ])
  const available = Number(listing.qty) - [...orders, ...donations].reduce((sum, item) => sum + Number(item.q || 0), 0)
  fail(q <= available, `Only ${Math.max(available, 0)} available to donate`)
  const dest = listing.cat === 'Organic Scraps' || expired(listing) ? 'compost' : 'human'
  const src = listing.cat === 'Organic Scraps' ? 'organic' : dest === 'compost' ? 'expired' : 'fresh'
  const row = await Donation.create({
    id: id(), lid: listing.id, name: listing.name, cat: listing.cat, unit: listing.unit,
    biz: req.user.name, bizId: req.user.id, bizAddress: req.user.profile.address,
    q, q0: q, dl: req.body.dl || 'Today, 6 PM',
    status: 'offered', dest, src, rejections: []
  })
  const orgs = await User.find({role: 'org'})
  await Promise.all(orgs.filter(org => matches(org, row)).map(org =>
    notify(org.id, 'donation', 'New donation offer', `${q} ${listing.unit} ${listing.name} from ${req.user.name}`, '/org/feed')))
  res.status(201).json({item: row})
})

export const updateDonation = asyncHandler(async (req, res) => {
  const row = await Donation.findOne({id: req.params.id})
  if (!row) throw new HttpError(404, 'Donation not found')
  const listing = await Listing.findOne({id: row.lid})
  fail(row.dest !== 'compost' && req.user.profile.type !== 'Compost Facility', 'Compost listings use the collection workflow, not donations')
  const action = req.body.action
  if (action === 'accept' || action === 'reject') {
    fail(action !== 'accept' || !nonDistributable(listing), 'This listing is held for manual review and cannot be accepted yet')
    fail(req.user.role === 'org' && row.status === 'offered' && matches(req.user, row), 'This offer is no longer available')
    if (action === 'accept') {
      const q = Number(req.body.q), min = Number(req.user.profile.min || 1), max = Math.min(row.q, Number(req.user.profile.max || 200))
      fail(Number.isInteger(q) && q >= min && q <= max, `Quantity must be ${min} to ${max}`)
      row.set({q, status: 'accepted', orgId: req.user.id, org: req.user.name})
      await notify(row.bizId, 'donation', 'Donation accepted', `${req.user.name} accepted ${q} ${row.unit} of ${row.name}`, '/business/donations')
    } else {
      const reason = String(req.body.reason || '').trim()
      fail(reason.length > 0, 'Add a reason')
      row.set('rejections', [...(row.rejections || []), {orgId: req.user.id, org: req.user.name, reason}])
      const orgs = await User.find({role: 'org'})
      if (!orgs.some(org => matches(org, row) && !row.rejections.some(r => r.orgId === org.id))) row.set('status', 'rejected')
      await notify(row.bizId, 'donation', 'Donation declined', `${req.user.name} declined ${row.name}: ${reason}`, '/business/donations')
    }
  } else if (action === 'schedule') {
    const isAssignedOrganization = req.user.role === 'org' && row.orgId === req.user.id
    const isOwningBusiness = req.user.role === 'business' && row.bizId === req.user.id
    fail(isAssignedOrganization || isOwningBusiness, 'Only the assigned organization or owning business can schedule this donation')
    fail(row.status === 'accepted', 'This donation cannot be scheduled')
    fail(!nonDistributable(listing), 'This listing is held for manual review or is no longer eligible for distribution')
    const collectionMode = req.body.collectionMode
    fail(['delivery', 'pickup'].includes(collectionMode), 'Choose pickup or delivery')
    const slot = String(req.body.slot || '').trim()
    fail(slot.length > 0, 'Choose a collection time')
    let collectionAddress = row.bizAddress
    if (collectionMode === 'delivery') {
      if (req.user.role === 'org') collectionAddress = req.user.profile.address
      else {
        const org = await User.findOne({id: row.orgId}).select('profile')
        collectionAddress = org?.profile?.address
      }
      fail(collectionAddress, 'The organization needs a delivery address on its profile')
    }
    row.set({status: 'scheduled', slot, collectionMode, collectionAddress, code: code(), tries: 0, locked: false, verified: false})
    const notifyId = req.user.role === 'business' ? row.orgId : row.bizId
    await notify(notifyId, 'donation', 'Collection scheduled', `${req.user.name} scheduled ${row.name} for ${slot} (${collectionMode}).`, req.user.role === 'business' ? '/org/collections' : '/business/donations')
  } else if (action === 'reissue' || action === 'verify' || action === 'collect') {
    fail(req.user.role === 'org' && row.orgId === req.user.id, 'You can only manage your own collection')
    if (action === 'reissue') {
      fail(row.status === 'scheduled' && !row.verified, 'A new code cannot be issued now')
      row.code = code()
      row.tries = 0
      row.locked = false
      await notify(row.bizId, 'donation', 'New handover code', `${row.org} requested a new code for ${row.name}: ${row.code}`, '/business/donations')
    } else if (action === 'verify') {
      fail(row.status === 'scheduled', 'This collection is not ready for verification')
      fail(!row.locked, 'Too many wrong attempts. Request a new code.')
      const given = String(req.body.code || '').trim()
      fail(/^\d{4}$/.test(given), 'Enter the 4-digit code')
      if (row.code !== given) {
        row.tries = (row.tries || 0) + 1
        if (row.tries >= 3) row.locked = true
        await row.save()
        throw new HttpError(400, row.locked ? 'Too many wrong attempts. Request a new code.' : `Wrong code. ${3 - row.tries} attempts left`)
      }
      row.verified = true
      row.verifiedAt = Date.now()
      row.tries = 0
      await notify(row.bizId, 'donation', 'Handover code verified', `${row.org} verified the code for ${row.name}.`, '/business/donations')
    } else {
      fail(row.status === 'scheduled' && row.verified, 'Verify the handover code first')
      const actual = Number(req.body.actual)
      fail(Number.isInteger(actual) && actual >= 0 && actual <= row.q, `Enter a quantity between 0 and ${row.q}`)
      row.act = actual
      row.status = actual === row.q ? 'collected' : 'discrepancy'
      row.doneAt = Date.now()
      await notify(row.bizId, 'donation', actual === row.q ? 'Donation collected' : 'Quantity discrepancy', `${row.org} recorded ${actual} of ${row.q} ${row.unit} for ${row.name}.`, '/business/donations')
    }
  } else if (action === 'dispatch') {
    fail(req.user.role === 'business' && row.bizId === req.user.id, 'You can only manage your own donations')
    fail(row.status === 'scheduled' && row.collectionMode === 'delivery' && !row.verified, 'This donation cannot be dispatched')
    const next = {scheduled: 'packed', packed: 'dispatched'}
    const dispatch = next[row.dispatch || 'scheduled']
    fail(dispatch, 'Already dispatched')
    row.dispatch = dispatch
    if (dispatch === 'dispatched') {
      row.prog = 0
      row.dispatchedAt = Date.now()
    }
    await notify(row.orgId, 'donation', dispatch === 'packed' ? 'Donation packed' : 'Donation dispatched', `${row.biz} ${dispatch} ${row.name}.`, '/org/collections')
  } else if (action === 'resolve') {
    fail(req.user.role === 'business' && row.bizId === req.user.id && row.status === 'discrepancy', 'This discrepancy cannot be resolved')
    row.status = 'collected'
    await notify(row.orgId, 'donation', 'Recorded quantity accepted', `${row.biz} accepted ${row.act} ${row.unit} of ${row.name}.`, '/org/collections')
  } else if (action === 'delete') {
    fail(req.user.role === 'business' && row.bizId === req.user.id && ['offered', 'rejected'].includes(row.status), 'This donation can no longer be deleted')
    await row.deleteOne()
    return res.json({deleted: true})
  } else throw new HttpError(400, 'Unknown donation action')
  await row.save()
  res.json({item: row})
})