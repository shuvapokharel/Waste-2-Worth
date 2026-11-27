export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)
  const uploadStatus = err.name === 'MulterError'
    ? err.code === 'LIMIT_FILE_SIZE' ? 413 : 400
    : undefined
  const status = err.status || uploadStatus || (err.name === 'ValidationError' || err instanceof SyntaxError && 'body' in err ? 400 : err.code === 11000 ? 409 : 500)
  const message = err.code === 11000 ? 'An account with that value already exists' : err.message || 'Internal server error'
  if (status >= 500) console.error(err)
  res.status(status).json({error: message})
}