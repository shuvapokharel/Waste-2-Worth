import {User, Listing, Donation, Order} from '../models/index.js'
import {asyncHandler, HttpError} from '../utils/errors.js'
import {PHONE_RE, fail, validatePan, publicUser} from '../utils/validate.js'

const TYPE_CATS = {
  'Food Bank': ['Bakery', 'Meals', 'Vegetables', 'Fruits', 'Packaged'],
  'Animal Shelter': ['Vegetables', 'Fruits'],
  'Compost Facility': ['Bakery', 'Meals', 'Vegetables', 'Fruits', 'Packaged', 'Organic Scraps']
}

export const updateProfile = asyncHandler(async (req, res) => {
  const b = req.body
  const user = req.user
  const name = String(b.name ?? user.name).trim()
  const phone = String(b.phone ?? user.phone).trim()
  const address = String(b.address ?? user.profile.address ?? '').trim()
  fail(name.length >= 2, 'Enter a valid name')
  fail(PHONE_RE.test(phone), 'Phone number must be exactly 10 digits')
  fail(address.length >= 3, 'Enter an address')
  if (await User.exists({phone, id: {$ne: user.id}})) throw new HttpError(409, 'This phone number is already registered')
  const profile = {...user.profile, address}
  if (user.role !== 'customer') {
    profile.regNo = String(b.regNo ?? profile.regNo ?? '').trim()
    validatePan(profile.regNo)
  }
  if (user.role === 'business') profile.pick = String(b.pick ?? profile.pick ?? '4 PM – 7 PM').trim()
  if (user.role === 'org') {
    profile.desc = String(b.desc ?? profile.desc ?? '').trim()
    if (b.cats) profile.cats = b.cats
    if (b.min !== undefined) profile.min = Number(b.min)
    if (b.max !== undefined) profile.max = Number(b.max)
    if (b.pickup) profile.pickup = {...profile.pickup, ...b.pickup}
    fail(Number.isInteger(profile.min) && profile.min >= 1 && Number.isInteger(profile.max) && profile.max >= profile.min, 'Minimum and maximum quantities are invalid')
    fail(Array.isArray(profile.cats) && profile.cats.length > 0 && profile.cats.every(cat => TYPE_CATS[profile.type]?.includes(cat)), 'Choose valid accepted categories for your organization type')
  }
  user.name = name
  user.contact = user.role === 'customer' ? name : String(b.contact ?? user.contact).trim()
  user.phone = phone
  user.profile = profile
  await user.save()
  if (user.role === 'business') {
    await Listing.updateMany({bizId: user.id}, {$set: {biz: name, pick: profile.pick}})
    await Donation.updateMany({bizId: user.id}, {$set: {biz: name}})
  } else if (user.role === 'org') await Donation.updateMany({orgId: user.id}, {$set: {org: name}})
  else await Order.updateMany({custId: user.id}, {$set: {cust: name}})
  res.json({user: publicUser(user)})
})

export const getPublicProfile = asyncHandler(async (req, res) => {
  const user = await User.findOne({id: req.params.id})
  if (!user) throw new HttpError(404, 'Profile not found')
  const dto = publicUser(user)
  if (user.id === req.user.id) {
    dto.email = user.email
    dto.phone = user.phone
  } else if (user.role === 'customer' && req.user.role === 'business') {
    const ownListings = await Listing.find({bizId: req.user.id}).select('id')
    const listingIds = ownListings.map(listing => listing.id)
    const liveOrder = await Order.exists({custId: user.id, lid: {$in: listingIds}, status: {$in: ['reserved', 'confirmed', 'ready', 'out for delivery']}})
    if (liveOrder) dto.phone = user.phone
  }
  res.json({user: dto})
})