import {randomInt, randomUUID} from 'node:crypto'
import {Listing, Order, Donation} from '../models/index.js'
import {asyncHandler, HttpError} from '../utils/errors.js'
import {fail} from '../utils/validate.js'
import {notify} from '../utils/notifications.js'
import {effectiveExpiryDate, getManualDates} from '../utils/listingDates.js'

const live = ['reserved', 'confirmed', 'ready', 'out for delivery']
const id = () => `W2W${randomUUID().slice(0, 8).toUpperCase()}`
const code = () => String(randomInt(1000, 10000))
const expired = listing => {
  const expiry = effectiveExpiryDate(getManualDates(listing))
  return expiry && expiry < new Date().toISOString().slice(0, 10)
}
const nonDistributable = listing => !listing || listing.distributionBlocked || listing.dest === 'compost'
  || listing.cat === 'Organic Scraps' || expired(listing)
const recordStatus = (order, status) => {
  const stages = order.mode === 'delivery'
    ? ['reserved', 'confirmed', 'ready', 'out for delivery', 'completed']
    : ['reserved', 'confirmed', 'ready', 'completed']
  const currentIndex = stages.indexOf(order.status)
  const existing = Array.isArray(order.statusHistory) ? order.statusHistory : []
  const history = stages.slice(0, currentIndex + 1).map(stage =>
    existing.find(event => event.status === stage)
      || (stage === 'reserved' ? {status: stage, ts: Number(order.ts) || Date.now()} : null)
  ).filter(Boolean)
  history.push({status, ts: Date.now()})
  order.set({status, statusHistory: history})
}

export const listOrders = asyncHandler(async (req, res) => {
  const query = req.user.role === 'business' ? {lid: {$in: (await Listing.find({bizId: req.user.id})).map(x => x.id)}} : {custId: req.user.id}
  res.json({items: await Order.find(query).sort({ts: -1})})
})

export const createOrder = asyncHandler(async (req, res) => {
  const {lid, q, pay, mode, addr} = req.body
  const listing = await Listing.findOne({id: lid, status: 'active', type: {$ne: 'donation'}})
  if (!listing) throw new HttpError(404, 'This listing is not available for sale')
  fail(!listing.distributionBlocked, 'This listing is held for manual food or date review and cannot be distributed yet')
  fail(listing.cat !== 'Organic Scraps' && !expired(listing), 'This item cannot be sold')
  fail(Number.isInteger(q) && q > 0, 'Quantity must be at least 1')
  fail(['pickup', 'delivery'].includes(mode), 'Choose pickup or delivery')
  fail(['eSewa', 'Khalti', 'Fonepay', 'Cash at pickup'].includes(req.body.pay), 'Choose a supported payment method')
  if (mode === 'delivery') fail(typeof addr === 'string' && addr.trim().length > 0, 'Enter a delivery address')
  const [orders, donations] = await Promise.all([
    Order.find({lid, status: {$nin: ['cancelled']}}),
    Donation.find({lid, status: {$nin: ['rejected']}})
  ])
  const sold = orders.reduce((sum, item) => sum + Number(item.q || 0), 0)
  const donated = donations.reduce((sum, item) => sum + Number(item.q || 0), 0)
  const remaining = Number(listing.qty) - sold - donated
  const heldForDonations = listing.donate ? Math.max(0, Number(listing.thr || 0) - donated) : 0
  const available = Math.max(0, remaining - heldForDonations)
  fail(q <= available, available > 0 ? `Only ${available} left` : 'This item is no longer available')
  const ts = Date.now()
  const order = await Order.create({
    id: id(), lid, custId: req.user.id, cust: req.user.name, q, total: q * Number(listing.price),
    fee: mode === 'delivery' ? 50 : 0, mode, addr: (addr || '').trim(), pay: String(pay || 'Cash at pickup'),
    status: 'reserved', statusHistory: [{status: 'reserved', ts}], code: code(), ts, biz: listing.biz, bizId: listing.bizId
  })
  await notify(listing.bizId, 'order', `New order ${order.id}`, `${req.user.name} ordered ${q} × ${listing.name}`, '/business/orders')
  res.status(201).json({item: order})
})

export const updateOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({id: req.params.id})
  if (!order) throw new HttpError(404, 'Order not found')
  const listing = await Listing.findOne({id: order.lid})
  const action = req.body.action
  if (action === 'cancel') {
    fail(order.custId === req.user.id && ['reserved', 'confirmed'].includes(order.status), 'This order cannot be cancelled')
    recordStatus(order, 'cancelled')
    await order.save()
    await notify(listing.bizId, 'order', `Order ${order.id} cancelled`, `${req.user.name} cancelled the reservation.`, '/business/orders')
  } else {
    fail(req.user.role === 'business' && listing?.bizId === req.user.id, 'You can only manage your own orders')
    if (action === 'advance') {
      fail(!nonDistributable(listing), 'This listing is held for manual review or is no longer eligible for distribution')
      const next = {reserved: 'confirmed', confirmed: 'ready'}
      if (order.mode === 'delivery' && order.status === 'ready') next.ready = 'out for delivery'
      fail(next[order.status], 'This order cannot move to the next step')
      recordStatus(order, next[order.status])
      if (order.status === 'out for delivery') {order.prog = 0; order.rider = {n: 'Bikash Tamang', ph: '+977 98XXXXXXXX'}}
      await order.save()
      await notify(order.custId, 'order', `Order ${order.id} is ${order.status}`, order.status === 'ready' ? 'Your order is ready for pickup or dispatch.' : 'The business updated your order.', '/customer/orders')
    } else if (action === 'verify') {
      fail(!nonDistributable(listing), 'This listing is held for manual review or is no longer eligible for distribution')
      fail(['ready', 'out for delivery'].includes(order.status), 'This order is not ready for handover')
      fail(String(req.body.code || '').trim() === order.code, 'Wrong code')
      recordStatus(order, 'completed')
      order.doneAt = Date.now()
      await order.save()
      await notify(order.custId, 'order', `Order ${order.id} complete`, 'Thanks for rescuing food! You earned 50 points.', '/customer/orders')
    } else throw new HttpError(400, 'Unknown order action')
  }
  res.json({item: order})
})