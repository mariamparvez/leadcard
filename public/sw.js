/* LeadCard offline cache.
 * - Pages: network first, so a new release shows up straight away; the cached copy is used offline.
 * - Built files in /assets/ have a content hash in their name, so they never change: cache first.
 * - Other files of this site (icon, manifest): served from cache, refreshed in the background.
 * Never touches Google, Firebase or Gemini requests: those go straight to the network,
 * and the card data itself is cached by Firestore on the device, not here.
 */
const VERSION = 'leadcard-v1'
// Old builds' files are dropped when a newer page is cached (see prune).
const SCOPE = self.registration.scope
const SHELL = SCOPE // index.html

// Cache the page and every built file it loads, so the app opens offline from the first visit.
async function precache() {
  const c = await caches.open(VERSION)
  const res = await fetch(SHELL, { cache: 'no-cache' })
  if (!res.ok) return
  const html = await res.clone().text()
  await c.put(SHELL, res)
  const files = [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((m) => new URL(m[1], SHELL).href)
  // Drop built files the current page no longer uses (older releases).
  for (const r of await c.keys()) if (r.url.includes('/assets/') && !files.includes(r.url)) await c.delete(r)
  await Promise.all(files.map(async (u) => { if (!(await c.match(u, { ignoreVary: true }))) await c.add(u).catch(() => {}) }))
}

self.addEventListener('install', (e) => {
  e.waitUntil(precache().catch(() => {}).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || !req.url.startsWith(SCOPE)) return
  const url = new URL(req.url)
  if (url.pathname.endsWith('.mp4') || req.headers.has('range')) return

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => { if (res.ok && url.href.split('#')[0].split('?')[0] === SHELL) precache().catch(() => {}); return res })
        .catch(() => caches.match(req, { ignoreVary: true }).then((hit) => hit || caches.match(SHELL, { ignoreVary: true }))),
    )
    return
  }

  if (url.pathname.includes('/assets/')) {
    e.respondWith(
      caches.match(req, { ignoreVary: true }).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)) }
        return res
      })),
    )
    return
  }

  e.respondWith(
    caches.match(req, { ignoreVary: true }).then((hit) => {
      const fresh = fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)) }
        return res
      }).catch(() => hit)
      return hit || fresh
    }),
  )
})
