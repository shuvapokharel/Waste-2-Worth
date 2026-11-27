import {Notification} from '../models/index.js'
import {asyncHandler, HttpError} from '../utils/errors.js'

export const listNotifications = asyncHandler(async (req, res) => res.json({items: await Notification.find({uid: req.user.id}).sort({ts: -1})}))

export const updateNotification = asyncHandler(async (req, res) => {
  if (req.params.id === 'all') {
    await Notification.updateMany({uid: req.user.id}, {$set: {read: true}})
    return res.json({ok: true})
  }
  const notification = await Notification.findOne({id: req.params.id, uid: req.user.id})
  if (!notification) throw new HttpError(404, 'Notification not found')
  if (req.body.action === 'dismiss') await notification.deleteOne()
  else if (req.body.action === 'read') {notification.read = true; await notification.save()}
  else throw new HttpError(400, 'Unknown notification action')
  res.json({ok: true})
})

export const clearNotifications = asyncHandler(async (req, res) => {
  await Notification.deleteMany({uid: req.user.id})
  res.json({ok: true})
})