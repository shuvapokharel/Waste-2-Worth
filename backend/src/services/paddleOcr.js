const textKeys = new Set(['text', 'rec_text', 'rec_texts', 'recognized_text', 'recognizedText'])

function collectText(value, output = []) {
  if (typeof value === 'string') {
    if (value.trim()) output.push(value.trim())
  } else if (Array.isArray(value)) {
    value.forEach(item => collectText(item, output))
  } else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (textKeys.has(key.toLowerCase())) collectText(item, output)
      else if (['result', 'results', 'data', 'ocr_result', 'ocrResult', 'res', 'pages'].includes(key)) collectText(item, output)
    }
  }
  return output
}

export async function extractLabelText(buffer, mimetype) {
  if (!process.env.PADDLEOCR_URL) {
    return {text: '', status: 'unavailable', message: 'PaddleOCR PP-OCRv5 is not configured. Enter label details manually.'}
  }
  const form = new FormData()
  form.append('image', new Blob([buffer], {type: mimetype}), `label.${mimetype === 'image/png' ? 'png' : mimetype === 'image/webp' ? 'webp' : 'jpg'}`)
  const headers = {}
  if (process.env.PADDLEOCR_API_KEY) headers.Authorization = `Bearer ${process.env.PADDLEOCR_API_KEY}`
  let response
  try {
    response = await fetch(process.env.PADDLEOCR_URL, {
      method: 'POST', headers, body: form, signal: AbortSignal.timeout(45000)
    })
  } catch {
    return {text: '', status: 'failed', message: 'PaddleOCR could not be reached. Enter label details manually or try again.'}
  }
  if (!response.ok) {
    return {text: '', status: 'failed', message: `PaddleOCR returned HTTP ${response.status}. Enter label details manually or try again.`}
  }
  const result = await response.json().catch(() => null)
  if (!result) return {text: '', status: 'failed', message: 'PaddleOCR returned an unreadable response. Enter label details manually.'}
  const text = [...new Set(collectText(result))].join('\n').slice(0, 12000)
  if (!text) return {text: '', status: 'no_text', message: 'No label text was recognized. Enter the product details and dates manually.'}
  return {text, status: 'completed', message: ''}
}