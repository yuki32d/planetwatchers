// Service Worker — Climate Risk Dashboard (v2)
// Strategy:
//   Static assets  → Cache First
//   /api/zone/*    → Network First (fallback to cache)
//   /mobile        → Cache First (PWA shell)

const CACHE_NAME = 'climate-risk-v2';
const API_CACHE  = 'climate-zone-api-v2';

const STATIC_ASSETS = [
  '/',
  '/mobile',
  '/index.html',
];

// ── Install: pre-cache static shell ──────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

// ── Activate: purge old caches ────────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME && k !== API_CACHE)
            .map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// ── Fetch: route requests ─────────────────────────────────────────────────────
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // API zone requests → Network First, fallback to cache
  if (url.pathname.startsWith('/api/zone')) {
    event.respondWith(networkFirstWithCache(request, API_CACHE));
    return;
  }

  // Navigation requests (SPA routes) → Cache First, fallback to network
  if (request.mode === 'navigate') {
    event.respondWith(cacheFirstWithNetwork(request, CACHE_NAME));
    return;
  }

  // Static assets → Cache First
  event.respondWith(cacheFirstWithNetwork(request, CACHE_NAME));
});

// ── Strategies ────────────────────────────────────────────────────────────────
async function networkFirstWithCache(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const networkRes = await fetch(request.clone());
    if (networkRes.ok) {
      cache.put(request, networkRes.clone());
    }
    return networkRes;
  } catch {
    const cached = await cache.match(request);
    if (cached) {
      // Inject offline header so UI knows
      const headers = new Headers(cached.headers);
      headers.set('X-Served-From', 'service-worker-cache');
      const body = await cached.text();
      return new Response(body, { status: 200, headers });
    }
    return new Response(
      JSON.stringify({ error: 'offline', cached: false }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

async function cacheFirstWithNetwork(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const networkRes = await fetch(request);
    const cache = await caches.open(cacheName);
    cache.put(request, networkRes.clone());
    return networkRes;
  } catch {
    // Return the offline shell for navigation
    if (request.mode === 'navigate') {
      const shell = await caches.match('/index.html');
      return shell ?? new Response('Offline', { status: 503 });
    }
    return new Response('Offline', { status: 503 });
  }
}

// ── Background Sync (future) ─────────────────────────────────────────────────
self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
