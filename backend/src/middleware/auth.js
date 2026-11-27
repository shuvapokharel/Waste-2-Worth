import jwt from 'jsonwebtoken'
import {User} from '../models/index.js'
import {asyncHandler, HttpError} from '../utils/errors.js'

export const authenticate = asyncHandler(async (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '')
  if (!token) throw new HttpError(401, 'Sign in to continue')
  let payload
  try { payload = jwt.verify(token, process.env.JWT_SECRET) } catch { throw new HttpError(401, 'Your session is invalid or expired') }
  const user = await User.findOne({id: payload.sub})
  if (!user) throw new HttpError(401, 'Account no longer exists')
  req.user = user
  next()
})

export const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new HttpError(403, 'You are not allowed to perform this action'))
  next()
}