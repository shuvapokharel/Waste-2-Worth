import {createHash, randomUUID} from 'node:crypto'
import {HttpError} from '../utils/errors.js'

function config() {
  const {CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret} = process.env
  if (!cloud || !key || !secret) throw new HttpError(503, 'Image uploads are not configured. Set the Cloudinary credentials in backend/.env.')
  return {cloud, key, secret}
}

function signature(params, secret) {
  const canonical = Object.keys(params).sort().map(key => `${key}=${params[key]}`).join('&')
  return createHash('sha1').update(canonical + secret).digest('hex')
}

async function cloudinaryRequest(path, fields) {
  const {cloud, key, secret} = config()
  const params = {...fields, timestamp: String(Math.floor(Date.now() / 1000))}
  const form = new FormData()
  for (const [name, value] of Object.entries(params)) form.append(name, value)
  form.append('api_key', key)
  form.append('signature', signature(params, secret))
  let response
  try {
    response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/${path}`, {
      method: 'POST', body: form, signal: AbortSignal.timeout(30000)
    })
  } catch {
    throw new HttpError(502, 'Cloudinary could not be reached. Check the backend network connection and try again.')
  }
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new HttpError(502, 'Cloudinary rejected the image upload. Check the Cloudinary configuration and image format.')
  return result
}

export async function uploadImage(buffer, mimetype, bizId) {
  const folder = `w2w/${String(bizId).replace(/[^A-Za-z0-9_-]/g, '_')}`
  const publicId = randomUUID()
  const params = {folder, public_id: publicId, overwrite: 'false'}
  const {cloud, key, secret} = config()
  const uploadParams = {...params, timestamp: String(Math.floor(Date.now() / 1000))}
  const form = new FormData()
  for (const [name, value] of Object.entries(uploadParams)) form.append(name, value)
  form.append('api_key', key)
  form.append('signature', signature(uploadParams, secret))
  form.append('file', new Blob([buffer], {type: mimetype}), `${publicId}.${mimetype === 'image/png' ? 'png' : mimetype === 'image/webp' ? 'webp' : 'jpg'}`)
  let response
  try {
    response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`, {
      method: 'POST', body: form, signal: AbortSignal.timeout(30000)
    })
  } catch {
    throw new HttpError(502, 'Cloudinary could not be reached. Check the backend network connection and try again.')
  }
  const result = await response.json().catch(() => ({}))
  if (!response.ok || !result.secure_url || !result.public_id) {
    throw new HttpError(502, 'Cloudinary rejected the image upload. Check the Cloudinary configuration and image format.')
  }
  return {url: result.secure_url, publicId: result.public_id}
}

export async function deleteImage(publicId) {
  const result = await cloudinaryRequest('destroy', {public_id: publicId})
  if (!['ok', 'not found'].includes(result.result)) throw new HttpError(502, 'Cloudinary could not remove this uploaded image.')
}