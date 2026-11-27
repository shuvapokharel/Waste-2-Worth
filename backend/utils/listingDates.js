const DATE_KEYS = ['manufacturingDate', 'expiryDate', 'bestBeforeDate', 'useByDate']

export function normalizeDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10)
  if (typeof value !== 'string') return ''
  const text = value.trim()
  if (!text) return ''
  const iso = /^(\d{4}-\d{2}-\d{2})(?:T.*)?$/.exec(text)
  if (iso) {
    const dateText = iso[1]
    const date = new Date(`${dateText}T00:00:00.000Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === dateText ? dateText : ''
  }
  const dmy = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(text)
  if (!dmy) return ''
  const [, day, month, year] = dmy
  const normalized = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  return normalizeDate(normalized)
}

export function dateAsDate(value) {
  const normalized = normalizeDate(value)
  return normalized ? new Date(`${normalized}T00:00:00.000Z`) : undefined
}

export function getManualDates(source = {}) {
  const dates = source.manualDates || {}
  const legacyDates = !DATE_KEYS.some(key => dates[key])
  return {
    manufacturingDate: normalizeDate(dates.manufacturingDate || (legacyDates ? source.mfg : '')),
    expiryDate: normalizeDate(dates.expiryDate || (legacyDates ? source.exp : '')),
    bestBeforeDate: normalizeDate(dates.bestBeforeDate),
    useByDate: normalizeDate(dates.useByDate)
  }
}

export function effectiveExpiryDate(manualDates) {
  const strictDates = [manualDates.expiryDate, manualDates.useByDate].filter(Boolean).sort()
  return strictDates[0] || manualDates.bestBeforeDate || ''
}

export function dateComparison(manualDates, labelData = {}, confirmed = false) {
  const results = {}
  for (const key of DATE_KEYS) {
    const manual = normalizeDate(manualDates[key])
    const extracted = normalizeDate(labelData[key])
    const rawText = labelData.dateEvidence?.[key]?.rawText
    results[`${key}Status`] = manual && extracted
      ? manual === extracted ? 'match' : 'mismatch'
      : !manual && extracted ? 'suggested'
        : rawText && !extracted ? 'requires_verification' : 'not_detected'
  }
  const statuses = Object.values(results)
  const needsReview = statuses.some(status => ['mismatch', 'requires_verification'].includes(status))
  results.overallStatus = needsReview ? confirmed ? 'manually_verified' : 'requires_verification'
    : statuses.includes('suggested') ? 'suggestions_available'
      : statuses.includes('match') ? 'verified' : 'manual_only'
  results.manuallyConfirmed = !!confirmed
  results.verifiedAt = confirmed ? new Date() : undefined
  return results
}

export function hasDateMismatch(verification) {
  return ['manufacturingDateStatus', 'expiryDateStatus', 'bestBeforeDateStatus', 'useByDateStatus']
    .some(key => ['mismatch', 'requires_verification'].includes(verification[key]))
}

export const LISTING_DATE_KEYS = DATE_KEYS