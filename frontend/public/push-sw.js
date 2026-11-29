/* Web Push for NivasOS, loaded into the generated service worker (workbox importScripts). Shows the notification
   the API sends ({ title, body, url, tag }), tells any open copy of the app so it refreshes right away (no
   polling), and opens the right screen when the notification is tapped. */
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  const tellOpenApps = self.clients
    .matchAll({ type: 'window', includeUncontrolled: true })
    .then((windows) => windows.forEach((w) => w.postMessage({ type: 'nivasos-push', tag: data.tag, url: data.url })))
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(data.title || 'NivasOS', {
        body: data.body || '',
        icon: '/pwa-192x192.png',
        badge: '/badge-96x96.png', // Android uses only its shape (alpha) in the status bar
        tag: data.tag,
        data: { url: data.url || '/' },
      }),
      tellOpenApps,
    ]),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const w of windows) {
        if (w.url.startsWith(self.location.origin) && 'focus' in w) {
          return w.focus().then(() => ('navigate' in w ? w.navigate(url) : undefined))
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
