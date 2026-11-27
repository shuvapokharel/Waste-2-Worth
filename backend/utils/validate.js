import {HttpError} from './errors.js'

export const PAN_RE = /^\d{9}$/
export const PHONE_RE = /^\d{10}$/
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const fail = (condition, message) => { if (!condition) throw new HttpError(400, message) }

export function validatePan(value) {
  fail(!value || PAN_RE.test(value), 'PAN number must contain exactly 9 digits')
}

export function publicUser(user) {
  const isPublicContact = user.role !== 'customer'
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    contact: user.contact,
    ...(isPublicContact ? {phone: user.phone, email: user.email} : {}),
    createdAt: user.createdAt,
    profile: user.profile
  }
}