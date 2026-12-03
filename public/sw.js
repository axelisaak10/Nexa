const CACHE_NAME = 'nexa-static-v4';
const OFFLINE_URL = '/offline.html';
const STATIC_ASSETS = [
  OFFLINE_URL,
  '/manifest.json',
  '/icons/apple-touch-icon.png',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/favicon.ico',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => Promise.allSettled(STATIC_ASSETS.map(path => cache.add(path))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('nexa-') && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);

  // Never cache or intercept private API traffic, authenticated requests or account pages.
  if (
    url.origin !== self.location.origin ||
    event.request.method !== 'GET' ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/profile') ||
    url.pathname.startsWith('/dashboard') ||
    url.pathname.startsWith('/admin') ||
    url.pathname.startsWith('/checkout') ||
    event.request.headers.has('authorization')
  ) {
    return;
  }

  // Public page navigations: Network-First with graceful offline.html fallback.
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cachedOffline = await caches.match(OFFLINE_URL);
        return cachedOffline || new Response('Sin conexión a internet.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      })
    );
    return;
  }

  // Static assets & product imagery: Cache-First with network fill.
  if (!STATIC_ASSETS.includes(url.pathname) && !url.pathname.startsWith('/_next/static/') && !url.pathname.startsWith('/images/')) return;
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)));
      }
      return response;
    }))
  );
});

self.addEventListener('message', event => {
  const payload = event.data;
  if (payload && payload.type === 'SHOW_LOCAL_NOTIFICATION' && self.registration?.showNotification) {
    const safePath = typeof payload.url === 'string' && /^\/(shop|cart|profile|favorites|tracking\/\d+)?$/.test(payload.url) ? payload.url : '/profile';
    event.waitUntil(self.registration.showNotification(payload.title || 'Nexa', {
      body: payload.body || 'Notificación activa en tu dispositivo.',
      icon: '/icons/icon-192x192.png',
      badge: '/icons/icon-192x192.png',
      tag: payload.tag || 'nexa-local',
      data: { url: safePath },
    }));
  }
});

self.addEventListener('push', event => {
  let data = {};
  try { data = event.data?.json() || {}; } catch { /* Malformed payloads still show a generic update. */ }
  const path = typeof data.url === 'string' && /^\/tracking\/\d+$/.test(data.url) ? data.url : '/profile';
  event.waitUntil(self.registration.showNotification(data.title || 'Nexa', {
    body: data.body || 'Hay una actualización. Consulta tus pedidos.',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-192x192.png',
    tag: data.tag || 'nexa-update',
    data: { url: path },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const value = event.notification.data?.url;
  const path = typeof value === 'string' && /^\/tracking\/\d+$/.test(value) ? value : '/profile';
  const target = new URL(path, self.location.origin).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async clients => {
    const existing = clients.find(client => new URL(client.url).origin === self.location.origin);
    if (existing) { await existing.navigate(target); return existing.focus(); }
    return self.clients.openWindow(target);
  }));
});
