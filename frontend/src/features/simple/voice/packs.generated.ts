// Written by tools/make_voice_packs.py: do not edit. Run it again after changing phrases.ts.
import type { Lang } from './phrases'

export const VOICE_PACKS: Record<Lang, { url: string; bytes: number }> = {
  kn: { url: '/voice/kn-56b64faa49.pack', bytes: 2108602 },
  hi: { url: '/voice/hi-195d7fb20e.pack', bytes: 1758866 },
  ta: { url: '/voice/ta-cb6a864262.pack', bytes: 1987073 },
  te: { url: '/voice/te-e044636ee1.pack', bytes: 1927507 },
  en: { url: '/voice/en-193b181658.pack', bytes: 1882948 },
}
