import bcrypt from 'bcryptjs'
import {randomUUID} from 'node:crypto'
import {User, Listing, Order, Donation, Review, Notification} from '../models/index.js'
import {asyncHandler, HttpError} from '../utils/errors.js'
import {createToken} from '../utils/auth.js'
import {EMAIL_RE, PHONE_RE, fail, publicUser, validatePan} from '../utils/validate.js'
import {effectiveExpiryDate, getManualDates} from '../utils/listingDates.js'

const ORG_TYPES = ['Food Bank', 'Animal Shelter', 'Compost Facility']
const TYPE_CATS = {
  'Food Bank': ['Bakery', 'Meals', 'Vegetables', 'Fruits', 'Packaged'],
  'Animal Shelter': ['Vegetables', 'Fruits'],
  'Compost Facility': ['Bakery', 'Meals', 'Vegetables', 'Fruits', 'Packaged', 'Organic Scraps']
}

function donationDto(row) {
  const donation = row.toObject()
  if (donation.status === 'scheduled' && donation.dispatch === 'dispatched' && donation.dispatchedAt) {
    const elapsed = Math.max(0, Date.now() - donation.dispatchedAt)
    donation.prog = Math.min(100, Math.max(Number(donation.prog) || 0, Math.floor(elapsed / 2500) * 10))
  }
  return donation
}

function accountProfile(body) {
  const {role} = body
  const profile = {address: body.address.trim()}
  if (role === 'business') Object.assign(profile, {regNo: body.regNo?.trim() || '', pick: body.pick || '4 PM – 7 PM'})
  if (role === 'org') Object.assign(profile, {
    type: body.orgType,
    regNo: body.regNo?.trim() || '',
    contactPerson: body.name.trim(),
    desc: body.desc?.trim() || '',
    cats: [...TYPE_CATS[body.orgType]],
    min: 1,
    max: 200,
    pickup: body.pickup || {enabled: true, address: body.address.trim(), instructions: ''}
  })
  return profile
}

export const register = asyncHandler(async (req, res) => {
  const b = req.body
  fail(['customer', 'business', 'org'].includes(b.role), 'Choose a valid account type')
  const name = b.role === 'business' ? b.bizName : b.role === 'org' ? b.orgName : b.name
  fail(typeof name === 'string' && name.trim().length >= 2, 'Enter a valid name')
  fail(typeof b.name === 'string' && b.name.trim().length >= 2, 'Enter the contact person or full name')
  fail(typeof b.address === 'string' && b.address.trim().length >= 3, 'Enter an address')
  fail(typeof b.email === 'string' && EMAIL_RE.test(b.email.trim()), 'Enter a valid email address')
  fail(typeof b.phone === 'string' && PHONE_RE.test(b.phone.trim()), 'Phone number must be exactly 10 digits')
  fail(typeof b.password === 'string' && b.password.length >= 8 && /[A-Za-z]/.test(b.password) && /\d/.test(b.password), 'Password must be 8+ characters and include a letter and a number')
  fail(b.role !== 'org' || ORG_TYPES.includes(b.orgType), 'Choose a valid organization type')
  validatePan(b.regNo?.trim())
  const email = b.email.trim().toLowerCase()
  if (await User.exists({$or: [{email}, {phone: b.phone.trim()}]})) throw new HttpError(409, 'An account with this email or phone already exists')
  const user = await User.create({
    id: `U${randomUUID().replace(/-/g, '')}`,
    role: b.role,
    name: name.trim(),
    contact: b.name.trim(),
    email,
    phone: b.phone.trim(),
    passwordHash: await bcrypt.hash(b.password, 12),
    profile: accountProfile({...b, name: b.name})
  })
  res.status(201).json({token: createToken(user.id), user: publicUser(user)})
})

export const login = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase()
  const password = req.body.password
  const user = await User.findOne({email}).select('+passwordHash')
  if (!user || typeof password !== 'string' || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Incorrect email or password')
  }
  res.json({token: createToken(user.id), user: publicUser(user)})
})

export const me = asyncHandler(async (req, res) => res.json({user: {...publicUser(req.user), email: req.user.email}}))

export const bootstrap = asyncHandler(async (req, res) => {
  const [users, listings, orders, donations, reviews, notifs] = await Promise.all([
    User.find().sort({createdAt: 1}),
    Listing.find(),
    Order.find(),
    Donation.find(),
    Review.find(),
    Notification.find({uid: req.user.id})
  ])
  const ownListingIds = new Set(listings.filter(x => x.bizId === req.user.id).map(x => x.id))
  const compostCollections = listings
    .filter(listing => {
      if (listing.dest !== 'compost') return false
      if (req.user.role === 'business') return listing.bizId === req.user.id
      if (req.user.role !== 'org' || req.user.profile.type !== 'Compost Facility') return false
      const profile = req.user.profile
      const belongsToFacility = listing.compostOrgId === req.user.id
      const availableForFacility = listing.status === 'active'
        && (!listing.compostStatus || listing.compostStatus === 'available')
        && (profile.cats || []).includes(listing.cat)
        && Number(listing.qty) >= Number(profile.min || 1)
        && Number(listing.qty) <= Number(profile.max || 200)
      return belongsToFacility || availableForFacility
    })
    .map(listing => ({...listing.toObject(), compostStatus: listing.compostStatus || 'available'}))
  const customersWithLiveOrders = new Set(orders
    .filter(x => ownListingIds.has(x.lid) && ['reserved', 'confirmed', 'ready', 'out for delivery'].includes(x.status))
    .map(x => x.custId))
  const today = new Date().toISOString().slice(0, 10)
  const blockedListingIds = new Set(listings.filter(listing => {
    const expiry = effectiveExpiryDate(getManualDates(listing))
    return listing.distributionBlocked || listing.dest === 'compost' || listing.cat === 'Organic Scraps' || expiry && expiry < today
  }).map(listing => listing.id))
  const exposedUsers = users.map(user => {
    const dto = publicUser(user)
    if (user.id === req.user.id) return {...dto, email: user.email, phone: user.phone}
    if (req.user.role === 'business' && customersWithLiveOrders.has(user.id)) return {...dto, phone: user.phone}
    return dto
  })
  let visibleOrders = []
  let visibleDonations = []
  if (req.user.role === 'business') {
    const listingIds = new Set(listings.filter(x => x.bizId === req.user.id).map(x => x.id))
    visibleOrders = orders.filter(x => listingIds.has(x.lid)).map(x => x.toObject())
    visibleDonations = donations.filter(x => x.bizId === req.user.id && x.dest !== 'compost').map(donationDto)
  } else if (req.user.role === 'org') {
    if (req.user.profile.type !== 'Compost Facility') {
      visibleDonations = donations.filter(x => x.dest !== 'compost'
        && (x.orgId === req.user.id || x.status === 'offered')
        && !(x.status === 'offered' && blockedListingIds.has(x.lid))).map(donationDto)
    }
  } else {
    visibleOrders = orders.map(x => x.custId === req.user.id
      ? x.toObject()
      : {id: x.id, lid: x.lid, q: x.q, status: x.status})
    visibleDonations = donations.map(x => ({id: x.id, lid: x.lid, q: x.q, status: x.status}))
  }
  res.json({
    user: {...publicUser(req.user), email: req.user.email, phone: req.user.phone},
    users: exposedUsers,
    db: {
      listings: listings.map(x => x.toObject()),
      orders: visibleOrders,
      compostCollections,
      donations: visibleDonations,
      reviews: reviews.map(x => x.toObject()),
      notifs: notifs.map(x => x.toObject()),
      favs: {[req.user.id]: req.user.profile.favs || []}
    }
  })
})