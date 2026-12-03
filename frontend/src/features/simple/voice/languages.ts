import type { SimpleLang } from '../simpleMode'

/** Each language shown by its first letter, so it can be picked without reading its name. */
export const LANG_OPTIONS: { lang: SimpleLang; glyph: string; name: string; native: string }[] = [
  { lang: 'kn', glyph: 'ಅ', name: 'Kannada', native: 'ಕನ್ನಡ' },
  { lang: 'hi', glyph: 'अ', name: 'Hindi', native: 'हिन्दी' },
  { lang: 'ta', glyph: 'அ', name: 'Tamil', native: 'தமிழ்' },
  { lang: 'te', glyph: 'అ', name: 'Telugu', native: 'తెలుగు' },
  { lang: 'en', glyph: 'A', name: 'English', native: 'English' },
]
