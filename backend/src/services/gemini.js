import {HttpError} from '../utils/errors.js'
import {normalizeDate} from '../utils/listingDates.js'

const unverifiedInspection = (analysisStatus, message) => ({
  moldDetected: false,
  discolorationDetected: false,
  textureAbnormality: false,
  visibleContamination: false,
  riskLevel: 'Unverified',
  confidence: 0,
  observations: [message],
  recommendation: 'Manual Inspection Required',
  analysisStatus,
  inspectedAt: new Date()
})

async function generateJson(prompt, image, mimeType) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return null
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash'
  let response
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        contents: [{parts: [{text: prompt}, ...(image ? [{inline_data: {mime_type: mimeType, data: image.toString('base64')}}] : [])]}],
        generationConfig: {responseMimeType: 'application/json', temperature: 0.1}
      }),
      signal: AbortSignal.timeout(45000)
    })
  } catch {
    throw new HttpError(502, 'Gemini could not be reached. The image is saved for manual review.')
  }
  if (!response.ok) throw new HttpError(502, `Gemini analysis failed with HTTP ${response.status}. The image is saved for manual review.`)
  const result = await response.json().catch(() => null)
  const text = result?.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('\n').trim()
  if (!text) throw new HttpError(502, 'Gemini returned no analysis. The image is saved for manual review.')
  try {
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''))
  } catch {
    throw new HttpError(502, 'Gemini returned an unreadable analysis. The image is saved for manual review.')
  }
}

export async function analyzeFoodCondition(image, mimeType) {
  if (!process.env.GEMINI_API_KEY) return unverifiedInspection('unavailable', 'Gemini is not configured; a person must inspect this food before distribution.')
  try {
    const data = await generateJson(
      'Analyze only visible physical food condition in this image. Return JSON with moldDetected, discolorationDetected, textureAbnormality, visibleContamination (booleans), riskLevel (Low, Medium, or High), confidence (0..1), observations (string array), recommendation (string). Look for mold/fungal growth, unusual green/white/black patches, discoloration/browning, abnormal texture, slime, decomposition, damage, and visible contamination. Never say or imply the food is safe: images cannot detect invisible bacteria or toxins. If mold or contamination is suspected, use High risk and recommend blocking distribution pending human review. Otherwise still require manual inspection; do not certify safety.',
      image,
      mimeType
    )
    const inspection = {
      moldDetected: data.moldDetected === true,
      discolorationDetected: data.discolorationDetected === true,
      textureAbnormality: data.textureAbnormality === true,
      visibleContamination: data.visibleContamination === true,
      riskLevel: ['Low', 'Medium', 'High'].includes(data.riskLevel) ? data.riskLevel : 'Medium',
      confidence: Math.max(0, Math.min(1, Number(data.confidence) || 0)),
      observations: Array.isArray(data.observations) ? data.observations.filter(item => typeof item === 'string').map(item => item.slice(0, 1000)).slice(0, 12) : [],
      recommendation: 'Manual Inspection Required',
      analysisStatus: 'completed',
      inspectedAt: new Date()
    }
    if (inspection.moldDetected || inspection.visibleContamination) inspection.riskLevel = 'High'
    if (!inspection.observations.length) inspection.observations.push('No specific visible abnormality was identified; invisible hazards cannot be ruled out.')
    return inspection
  } catch (error) {
    if (!(error instanceof HttpError)) throw error
    return unverifiedInspection('failed', `${error.message} Manual inspection is required.`)
  }
}

export async function interpretLabel(extractedText) {
  if (!process.env.GEMINI_API_KEY) return {interpretationStatus: 'unavailable'}
  try {
    const data = await generateJson(
      `Interpret only this OCR text from a food product label. Do not invent missing values. Return JSON with productName, ingredients (string array), manufacturingDate, expiryDate, bestBeforeDate, useByDate, batchNumber, storageInstructions, netWeight. Each date must be an object {isoDate: YYYY-MM-DD or empty string, rawText: exact date text copied from OCR or empty string}. Use day/month/year when unambiguous and leave isoDate empty when ambiguous. Keep expiry, best-before, and use-by separate. OCR text:\n${extractedText.slice(0, 12000)}`,
      null,
      null
    )
    const dateFields = ['manufacturingDate', 'expiryDate', 'bestBeforeDate', 'useByDate']
    const labelData = {
      productName: cleanText(data.productName),
      ingredients: Array.isArray(data.ingredients) ? data.ingredients.map(cleanText).filter(Boolean).slice(0, 100) : [],
      batchNumber: cleanText(data.batchNumber),
      storageInstructions: cleanText(data.storageInstructions),
      netWeight: cleanText(data.netWeight),
      extractedText,
      dateEvidence: {},
      interpretationStatus: 'completed'
    }
    for (const key of dateFields) {
      const field = data[key] && typeof data[key] === 'object' ? data[key] : {}
      labelData[key] = normalizeDate(field.isoDate || field.date) || ''
      labelData.dateEvidence[key] = {
        rawText: cleanText(field.rawText),
        normalizedDate: labelData[key]
      }
    }
    return labelData
  } catch (error) {
    if (!(error instanceof HttpError)) throw error
    return {
      productName: '',
      ingredients: [],
      batchNumber: '',
      storageInstructions: '',
      netWeight: '',
      extractedText,
      dateEvidence: {},
      interpretationStatus: 'failed',
      interpretationMessage: error.message
    }
  }
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim().slice(0, 4000) : ''
}

export {unverifiedInspection}