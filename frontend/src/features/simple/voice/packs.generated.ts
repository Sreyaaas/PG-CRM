// Written by tools/make_voice_packs.py: do not edit. Run it again after changing phrases.ts.
import type { Lang } from './phrases'

export const VOICE_PACKS: Record<Lang, { url: string; bytes: number }> = {
  kn: { url: '/voice/kn-56b64faa49.pack', bytes: 2108602 },
  hi: { url: '/voice/hi-56910a0935.pack', bytes: 1758866 },
  ta: { url: '/voice/ta-4c115be484.pack', bytes: 1987073 },
  te: { url: '/voice/te-b9a303ae9b.pack', bytes: 1927507 },
  en: { url: '/voice/en-ba8c00c2a9.pack', bytes: 1882948 },
}
