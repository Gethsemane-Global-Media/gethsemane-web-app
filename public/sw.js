const CACHE_VERSION = 'gethsemane-app-v9';
// Bible versions people downloaded for offline reading. They outlive app updates.
const BIBLES = 'gethsemane-bible-';
// Raise this when the KJV text is corrected: devices that downloaded it then fetch it again once.
const KJV_TEXT = '2';
// Notes which downloaded books have the corrected text, so an interrupted refresh goes on later.
const CORRECTED = 'gethsemane-corrected-texts';
const STATIC_ASSETS = ['/manifest.json', '/images/logos/gkni-logo.png'];

// The app's styling and lettering come from these addresses.
const STYLES = 'https://cdn.tailwindcss.com/';
const LETTERING = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

// How long to wait for a slow connection before opening the copy on the device.
const PATIENCE = 4000;

// A saved file counts whichever way the browser asks for it (hosts can send "Vary" headers).
const ANY = { ignoreVary: true };

const inTime = (promise, ms) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), ms))]);

const keep = async (cache, url, options) => {
  if (await cache.match(url, ANY)) return;
  const response = await fetch(url, options);
  if (response.ok || response.type === 'opaque') await cache.put(url, response);
};

// Saves the page together with every file it names, so the copy on the device always opens as a whole.
const keepPage = async (response) => {
  const cache = await caches.open(CACHE_VERSION);
  const html = await response.clone().text();
  const files = [...new Set(html.match(/\/assets\/[^"'\s)]+/g) || [])];
  await Promise.all(files.map((file) => keep(cache, file)));
  await cache.put('/', response);

  // Files of older versions are no longer needed.
  const kept = await cache.keys();
  await Promise.all(
    kept
      .map((request) => new URL(request.url))
      .filter((url) => url.origin === self.location.origin && url.pathname.startsWith('/assets/') && !files.includes(url.pathname))
      .map((url) => cache.delete(url.pathname, ANY))
  );
};

const keepLettering = async () => {
  const cache = await caches.open(CACHE_VERSION);
  const page = await cache.match('/', ANY);
  const html = page ? await page.text() : '';
  const link = (html.match(/https:\/\/fonts\.googleapis\.com\/css2[^"']+/) || [])[0];
  if (!link) return;
  const address = link.replace(/&amp;/g, '&');
  await keep(cache, address);
  const css = await (await cache.match(address, ANY)).text();
  await Promise.all((css.match(/https:\/\/fonts\.gstatic\.com\/[^)]+/g) || []).map((url) => keep(cache, url)));
};

// The old copy stays until the new one is here, so a download never gets a gap.
const refreshCorrected = async () => {
  if (!(await caches.has(`${BIBLES}kjv`))) return;
  const cache = await caches.open(`${BIBLES}kjv`);
  const notes = await caches.open(CORRECTED);
  const note = (address) => `/corrected/${KJV_TEXT}${address}`;
  const waiting = (await cache.keys()).map((request) => new URL(request.url).pathname);

  const work = async () => {
    for (let address = waiting.shift(); address; address = waiting.shift()) {
      if (await notes.match(note(address))) continue;
      const response = await fetch(address, { cache: 'reload' });
      // A missing file can come back as the app's own page.
      if (!response.ok || (response.headers.get('content-type') || '').includes('text/html')) continue;
      // The person may have removed the download in the meantime.
      if (!(await caches.has(`${BIBLES}kjv`))) return;
      await cache.put(address, response);
      await notes.put(note(address), new Response('done'));
    }
  };
  await Promise.allSettled(Array.from({ length: 4 }, work));
};

let refreshing = null;
const refreshOnce = () => {
  refreshing = refreshing || refreshCorrected().finally(() => (refreshing = null));
  return refreshing;
};

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_VERSION);
      await cache.addAll(STATIC_ASSETS);
      await keepPage(await fetch('/', { cache: 'reload' }));
    })()
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_VERSION && key !== CORRECTED && !key.startsWith(BIBLES)).map((key) => caches.delete(key))
        )
      )
  );
  self.clients.claim();
  // Not waited for: the app would stay blank until every book is here. It goes on at the next opening.
  refreshOnce().catch(() => undefined);
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  // The page tells us once it is open and its styling works, so a broken copy is never kept.
  if (event.data && event.data.type === 'KEEP_APP') {
    event.waitUntil(
      Promise.allSettled([
        keepLettering(),
        refreshOnce(),
        event.data.stylesWork && caches.open(CACHE_VERSION).then((cache) => keep(cache, STYLES, { mode: 'no-cors' })),
      ])
    );
  }
});

// Web Push: show the service reminder sent by the Laravel API.
// This works even when no tab of the site is open.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (error) {
    data = { body: event.data ? event.data.text() : '' };
  }

  const title = data.title || 'Gethsemane';
  const options = {
    body: data.body || 'Prepare for service today.',
    icon: data.icon || '/images/logos/gkni-logo.png',
    badge: data.icon || '/images/logos/gkni-logo.png',
    tag: data.tag || 'gethsemane-service-reminder',
    renotify: true,
    data: { url: data.url || '/' },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const targetUrl = new URL(
    (event.notification.data && event.notification.data.url) || '/',
    self.location.origin
  ).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === targetUrl && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});

self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Styling: the network first, and the copy on the device without one.
  if (url.href === STYLES) {
    event.respondWith(
      inTime(fetch(event.request), PATIENCE).catch(async () => (await caches.match(STYLES, ANY)) || fetch(event.request))
    );
    return;
  }

  // Lettering never changes at the same address.
  if (LETTERING.includes(url.origin)) {
    event.respondWith(caches.match(url.href, ANY).then((saved) => saved || fetch(event.request)));
    return;
  }

  // Leave other sites (Rooted API, R2 audio, YouTube) and media range requests to the
  // browser, so long audio streams and can seek instead of being cached whole.
  if (url.origin !== self.location.origin) return;
  if (event.request.headers.has('range')) return;

  // Network-only for API requests
  if (url.pathname.startsWith('/api/')) return;

  // 1. The app's page: the newest version when the connection is good, the copy on the device
  // when it is slow or gone. The new version is saved either way.
  if (event.request.mode === 'navigate') {
    const fresh = fetch(event.request);
    event.waitUntil(
      fresh
        .then((response) =>
          response.ok && (response.headers.get('content-type') || '').includes('text/html') && url.pathname === '/'
            ? keepPage(response.clone())
            : undefined
        )
        .catch(() => undefined)
    );
    event.respondWith(inTime(fresh, PATIENCE).then((response) => response.clone()).catch(async () => (await caches.match('/', ANY)) || fresh));
    return;
  }

  // 2. Cache-first with network fallback for hashed static assets
  event.respondWith(
    caches.match(event.request, ANY).then((cachedResponse) => {
      return (
        cachedResponse ||
        fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_VERSION).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        })
      );
    })
  );
});
