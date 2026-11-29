import type { VitePWAOptions } from 'vite-plugin-pwa'

export const pwaOptions: Partial<VitePWAOptions> = {
  // 'autoUpdate' (not FE-51's 'prompt'): a stale shell after a deploy showed a blank screen. UpdatePromptContainer
  // also checks for a new version whenever the app returns to the foreground (iOS rarely checks on its own).
  registerType: 'autoUpdate',
  includeAssets: [
    'pwa-192x192.png',
    'pwa-512x512.png',
    'pwa-maskable-512x512.png',
    'pwa-monochrome-512x512.png',
    'badge-96x96.png',
    'apple-touch-icon.png',
    'favicon.svg',
    'favicon-light.svg',
    'favicon-dark.svg',
  ],
  manifest: {
    name: 'NivasOS',
    short_name: 'NivasOS',
    description: 'Operating system for multi-building PG owners',
    theme_color: '#faf7f0',
    background_color: '#faf7f0',
    id: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    start_url: '/',
    categories: ['business', 'productivity'],
    // Long-press the home-screen icon (Android). Each opens the action directly; RoleRedirect sends owners and
    // caretakers to their own shell.
    shortcuts: [
      { name: 'Log payment', short_name: 'Payment', url: '/caretaker/payments?collect=1' },
      { name: 'Approve check-in', short_name: 'Check-in', url: '/caretaker/check-ins' },
      { name: 'Log expense', short_name: 'Expense', url: '/caretaker/expenses/new' },
    ],
    icons: [
      {
        src: '/pwa-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/pwa-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        // Android adaptive icon: full bleed, mark inside the safe zone (tools/generate_icons.py).
        src: '/pwa-maskable-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        // Android 13+ themed icons (Material You): the arch alone, recoloured to match the phone's wallpaper.
        src: '/pwa-monochrome-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'monochrome',
      },
    ],
  },
  workbox: {
    cleanupOutdatedCaches: true,
    skipWaiting: true,
    clientsClaim: true,
    globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
    // iPhone launch images: only read by iOS when the app is added to the Home Screen; ~0.5 MB, so not precached.
    globIgnores: ['**/splash/**'],
    // Push notifications: shows them and opens the right screen on tap (public/push-sw.js).
    importScripts: ['push-sw.js'],
    navigateFallbackDenylist: [/^\/api\//, /^\/health$/],
    runtimeCaching: [
      {
        urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
        handler: 'NetworkOnly',
      },
      {
        // Never cache public pages' data, KYC / onboarding photos or any cross-origin file (signed storage URLs).
        // Functions are inlined into the service worker, so this one may only use globals.
        urlPattern: ({ url }) =>
          url.origin !== (globalThis as unknown as { location: { origin: string } }).location.origin || /\/(public|kyc|onboarding|uploads)\//.test(url.pathname),
        handler: 'NetworkOnly',
      },
    ],
  },
}
