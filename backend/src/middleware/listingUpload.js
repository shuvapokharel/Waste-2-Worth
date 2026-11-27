import multer from 'multer'
import {HttpError} from '../utils/errors.js'

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])

export const listingUpload = multer({
  storage: multer.memoryStorage(),
  limits: {fileSize: 8 * 1024 * 1024, files: 6},
  fileFilter(req, file, callback) {
    if (!allowedTypes.has(file.mimetype)) return callback(new HttpError(415, 'Upload a JPEG, PNG, or WebP image (maximum 8 MB).'))
    callback(null, true)
  }
})

export function validateImageBuffer(file) {
  const buffer = file?.buffer
  if (!buffer) throw new HttpError(400, 'Choose an image to upload.')
  const jpeg = buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  const png = buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  const webp = buffer.length > 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP'
  if (!(file.mimetype === 'image/jpeg' && jpeg || file.mimetype === 'image/png' && png || file.mimetype === 'image/webp' && webp)) {
    throw new HttpError(415, 'The uploaded file is not a valid JPEG, PNG, or WebP image.')
  }
}