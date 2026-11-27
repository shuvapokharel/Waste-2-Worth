import {Listing} from '../models/index.js'
import {asyncHandler, HttpError} from '../utils/errors.js'
import {fail} from '../utils/validate.js'
import {notify} from '../utils/notifications.js'

const isCompostFacility = user => user.role === 'org' && user.profile.type === 'Compost Facility'

export const updateCompostCollection = asyncHandler(async (req, res) => {
  const {action} = req.body
  const user = req.user
  fail(isCompostFacility(user), 'Only compost facilities can manage compost collections')

  if (action === 'claim') {
    const profile = user.profile
    const row = await Listing.findOneAndUpdate({
      id: req.params.id,
      dest: 'compost',
      status: 'active',
      cat: {$in: profile.cats || []},
      qty: {$gte: Number(profile.min || 1), $lte: Number(profile.max || 200)},
      $or: [{compostStatus: 'available'}, {compostStatus: {$exists: false}}]
    }, {$set: {
      compostStatus: 'claimed',
      compostOrgId: user.id,
      compostOrg: user.name,
      compostClaimedAt: Date.now()
    }}, {new: true})
    if (!row) throw new HttpError(409, 'This collection is unavailable or does not match your facility requirements')
    await notify(row.bizId, 'system', 'Compost collection claimed', `${user.name} claimed ${row.name} for composting.`, '/business/listings')
    return res.json({item: row})
  }

  const row = await Listing.findOne({id: req.params.id, dest: 'compost'})
  if (!row) throw new HttpError(404, 'Compost collection not found')
  fail(row.compostOrgId === user.id, 'You can only manage collections claimed by your facility')

  if (action === 'schedule') {
    fail(row.compostStatus === 'claimed', 'This collection cannot be scheduled')
    const slot = String(req.body.slot || '').trim()
    fail(slot.length > 0, 'Choose a collection time')
    row.set({compostStatus: 'scheduled', compostSlot: slot, compostScheduledAt: Date.now()})
    await notify(row.bizId, 'system', 'Compost collection scheduled', `${user.name} scheduled ${row.name} for ${slot}.`, '/business/listings')
  } else if (action === 'collect') {
    fail(row.compostStatus === 'scheduled', 'Schedule this collection before marking it collected')
    row.set({compostStatus: 'collected', compostCollectedAt: Date.now()})
    await notify(row.bizId, 'system', 'Compost collected', `${user.name} collected ${row.name} for composting.`, '/business/listings')
  } else {
    throw new HttpError(400, 'Unknown compost collection action')
  }

  await row.save()
  res.json({item: row})
})