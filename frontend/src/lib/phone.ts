/**
 * Autofill, paste and contact pickers give "+91 98765 43210", "098765 43210" or "91-9876543210". The API wants the
 * bare 10 digits, so strip spaces / dashes / the country code / a trunk 0 before validating.
 */
export function normalizeIndianMobile(value: unknown): string {
  if (typeof value !== 'string') return ''
  const digits = value.replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2)
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1)
  return digits
}

/** Room for "+91 98765 43210" while typing; the stored value is normalised. */
export const PHONE_INPUT_MAX_LENGTH = 16
