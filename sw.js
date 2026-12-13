const V = 'cf-v7';
const SHELL = [
  './',
  'index.html',
  'config.js',
  'manifest.webmanifest',
  'icons/icon-192.png?v=2',
  'icons/icon-512.png?v=2',
  'icons/maskable-512.png?v=2'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(V)
      .then(c => Promise.allSettled(SHELL.map(u => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const r = e.request;
  const u = new URL(r.url);
  if (
    r.method !== 'GET' ||
    u.hostname.endsWith('supabase.co') ||
    u.hostname.includes('cartocdn.com') ||
    u.hostname.endsWith('tile.openstreetmap.org')
  ) return;

  if (r.mode === 'navigate') {
    e.respondWith(
      fetch(r)
        .then(x => {
          const c = x.clone();
          caches.open(V).then(h => h.put('index.html', c));
          return x;
        })
        .catch(() => caches.match('index.html'))
    );
    return;
  }

  e.respondWith(
    caches.match(r).then(h => {
      const n = fetch(r)
        .then(x => {
          if (x && (x.ok || x.type === 'opaque')) {
            const c = x.clone();
            caches.open(V).then(k => k.put(r, c));
          }
          return x;
        })
        .catch(() => h);
      return h || n;
    })
  );
});

// ====== Notificaciones Push ======
self.addEventListener('push', e => {
  let data = {
    title: 'Cuponeraff',
    body: '¡Tienes una nueva promoción disponible!',
    url: './'
  };
  if (e.data) {
    try {
      const parsed = e.data.json();
      data = { ...data, ...parsed };
    } catch (_) {
      data.body = e.data.text() || data.body;
    }
  }
  e.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: 'icons/icon-192.png?v=2',
      badge: 'icons/icon-192.png?v=2',
      vibrate: [150, 80, 150],
      data: { url: data.url || './' }
    })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const targetUrl = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const client of list) {
        if ('focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(targetUrl);
    })
  );
});