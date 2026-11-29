/**
 * Forgiving matching for search: every word typed must match the start of a word in the text ("sid jain" finds
 * "Siddharth Jain", "102" finds bed "102-A"), with a slip forgiven in longer names ("siddarth"), and 4+ digits
 * match anywhere in a phone number ("12345" finds 98450 12345). Returns 0 for no match; higher is closer.
 */

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function queryWords(q: string): string[] {
  return normalize(q).split(' ').filter(Boolean)
}

/** Words of a text, also split on - / . so "102-A" gives "102-a", "102" and "a". */
function textWords(text: string): string[] {
  const out: string[] = []
  for (const w of normalize(text).split(' ')) {
    if (!w) continue
    out.push(w)
    const parts = w.split(/[-/.,()]+/).filter(Boolean)
    if (parts.length > 1) out.push(...parts)
  }
  return out
}

/** Edit distance, stopping early once it exceeds `max`. */
function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      cur.push(v)
      if (v < rowMin) rowMin = v
    }
    if (rowMin > max) return max + 1
    prev = cur
  }
  return prev[b.length]
}

function slipsAllowed(word: string): number {
  if (word.length >= 8) return 2
  if (word.length >= 5) return 1
  return 0
}

/** How well one typed word matches the text: 3 exact word, 2 word start, 1 a near miss, 0 none. */
function wordScore(q: string, words: string[], digits: string, forgiving: boolean): number {
  let best = 0
  for (const w of words) {
    if (w === q) return 3
    if (w.startsWith(q)) best = Math.max(best, 2)
  }
  if (best) return best
  if (/^\d{4,}$/.test(q) && digits.includes(q)) return 2
  const slips = forgiving ? slipsAllowed(q) : 0
  if (slips) {
    for (const w of words) {
      if (w.length < 3) continue
      // Compare with the start of the word, a little shorter or longer than what was typed.
      for (let len = q.length - slips; len <= q.length + slips; len++) {
        if (len < 3 || len > w.length) continue
        if (distance(q, w.slice(0, len), slips) <= slips) return 1
      }
    }
  }
  return 0
}

export interface Searchable {
  /** Main text (a name or title): matches here count most. */
  primary: string
  /** Other text that can match: bed and room labels, building, keywords. */
  secondary?: string
  /** Phone number; 4+ digits typed match anywhere in it. */
  phone?: string | null
}

export function matchScore(words: string[], item: Searchable): number {
  if (words.length === 0) return 0
  const primary = textWords(item.primary)
  const all = item.secondary ? [...primary, ...textWords(item.secondary)] : primary
  const digits = (item.phone ?? '').replace(/\D/g, '')
  let total = 0
  for (const q of words) {
    // Slips are forgiven only in the main text: keywords and labels must be typed as they are.
    const s = Math.max(wordScore(q, primary, digits, true) * 2, wordScore(q, all, digits, false))
    if (s === 0) return 0
    total += s
  }
  // The text starting with the first word typed ranks highest.
  if (primary[0]?.startsWith(words[0])) total += 3
  return total
}

/** Splits text into parts, marking the starts of words that a typed word matched (for bold highlighting). */
export function highlightParts(text: string, words: string[]): { text: string; hit: boolean }[] {
  if (words.length === 0) return [{ text, hit: false }]
  const parts: { text: string; hit: boolean }[] = []
  const re = /[^\s\-/.,()]+|[\s\-/.,()]+/g
  for (const m of text.matchAll(re)) {
    const token = m[0]
    const lower = normalize(token)
    const q = words.filter((w) => lower.startsWith(w)).sort((a, b) => b.length - a.length)[0]
    if (q && lower.length > 0) {
      parts.push({ text: token.slice(0, q.length), hit: true })
      if (token.length > q.length) parts.push({ text: token.slice(q.length), hit: false })
    } else {
      parts.push({ text: token, hit: false })
    }
  }
  return parts
}
