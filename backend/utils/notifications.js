import {randomUUID} from 'node:crypto'
import {Notification} from '../models/index.js'

export async function notify(uid, kind, title, text, to) {
  if (!uid) return
  await Notification.create({id: `N${randomUUID().replace(/-/g, '')}`, uid, kind, title, text, to, ts: Date.now(), read: false})
}