import {randomUUID} from 'node:crypto'
import {Donation, Listing, Order, Review} from '../models/index.js'
import {asyncHandler, HttpError} from '../utils/errors.js'
import {fail} from '../utils/validate.js'
import {notify} from '../utils/notifications.js'

export const listReviews = asyncHandler(async (req, res) => res.json({items: await Review.find().sort({ts: -1})}))

export const createReview = asyncHandler(async (req, res) => {
  const {kind, refId, rating, text, tags} = req.body
  fail(['customer', 'org'].includes(req.user.role), 'Only customers and organizations can leave reviews')
  fail(Number.isInteger(rating) && rating >= 1 && rating <= 5, 'Choose a star rating')
  fail(typeof text !== 'string' || text.length <= 500, 'Keep the review under 500 characters')
  if (await Review.exists({kind, refId, fromId: req.user.id})) throw new HttpError(409, 'You already reviewed this')
  let bizId, subject
  if (kind === 'order' && req.user.role === 'customer') {
    const order = await Order.findOne({id: refId, custId: req.user.id, status: 'completed'})
    if (!order) throw new HttpError(403, 'You can review an order once it is complete')
    const listing = await Listing.findOne({id: order.lid})
    bizId = listing.bizId
    subject = `Order #${order.id} · ${order.q} × ${listing.name}`
  } else if (kind === 'donation' && req.user.role === 'org') {
    const donation = await Donation.findOne({id: refId, orgId: req.user.id, status: 'collected'})
    if (!donation) throw new HttpError(403, 'You can review a donation once it is collected')
    bizId = donation.bizId
    subject = `Donation · ${donation.act ?? donation.q} ${donation.unit} ${donation.name}`
  } else throw new HttpError(403, 'Not allowed')
  const review = await Review.create({
    id: `R${randomUUID().replace(/-/g, '')}`, kind, refId, fromId: req.user.id, from: req.user.name,
    fromRole: req.user.role, toBizId: bizId, subject, rating, tags: Array.isArray(tags) ? tags : [],
    text: (text || '').trim(), ts: Date.now()
  })
  await notify(bizId, 'review', `New ${rating}-star review`, `${req.user.name} reviewed your business.`, '/business/reviews')
  res.status(201).json({item: review})
})

export const updateReview = asyncHandler(async (req, res) => {
  const review = await Review.findOne({id: req.params.id, fromId: req.user.id})
  if (!review) throw new HttpError(404, 'Review not found')
  if (req.body.rating !== undefined) {
    fail(Number.isInteger(req.body.rating) && req.body.rating >= 1 && req.body.rating <= 5, 'Choose a star rating')
    review.rating = req.body.rating
  }
  if (req.body.text !== undefined) {
    fail(typeof req.body.text === 'string' && req.body.text.length <= 500, 'Keep the review under 500 characters')
    review.text = req.body.text.trim()
  }
  if (req.body.tags !== undefined) {
    fail(Array.isArray(req.body.tags), 'Review tags must be a list')
    review.tags = req.body.tags
  }
  await review.save()
  res.json({item: review})
})

export const deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findOneAndDelete({id: req.params.id, fromId: req.user.id})
  if (!review) throw new HttpError(404, 'Review not found')
  res.json({deleted: true})
})
