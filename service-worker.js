/* Qabas PWA Service Worker — offline app shell with optional SKIP_WAITING & strict cache exclusions */
const CACHE_NAME = 'qabas-shell-v82';
const SHARE_CACHE_NAME = 'qabas-share-target-v1';
const SHARE_CACHE_KEY = './__qabas_shared_json__';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/tailwind.min.css',
  './css/styles.css',
  './js/security.js',
  './js/data.js',
  './js/db.js',
  './js/sfx.js',
  './js/heatmap.js',
  './js/vendor/ts-fsrs.min.js',
  './js/sm2.js',
  './js/dictation.js',
  './js/match.js',
  './js/cloze.js',
  './js/imports.js',
  './js/speech.js',
  './js/grammar.js',
  './js/settings.js',
  './js/packs-ui.js',
  './js/dialogues.js',
  './js/sheet.js',
  './js/nav.js',
  './js/app.js',
  './icons/favicon.svg',
  './icons/favicon.ico',
  './icons/favicon-32.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

const CORE_ASSET_PATHS = new Set(
  CORE_ASSETS.map((asset) => new URL(asset, self.location.href).pathname)
);

function isCoreAssetRequest(url) {
  return CORE_ASSET_PATHS.has(url.pathname);
}

const OPTIONAL_ASSETS = [
  './packs/audio-map.json'
];

const UI_CDN_HOSTS = new Set([
  'fonts.googleapis.com',
  'fonts.gstatic.com'
]);

function isAudioMapRequest(url) {
  const p = url.pathname;
  return p === '/packs/audio-map.json' || p.endsWith('/packs/audio-map.json');
}

function isPacksDynamicOrAudio(url) {
  const p = url.pathname;
  if (isAudioMapRequest(url)) return false;
  return (
    p === '/packs/manifest.json' ||
    p.endsWith('/packs/manifest.json') ||
    p.includes('/packs/split/') ||
    p.startsWith('/packs/') ||
    p.includes('/packs/')
  );
}

function isExcludedRequest(request, url) {
  if (request.method !== 'GET') return true;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;

  const p = url.pathname;
  // Never cache local TTS server or dynamic API endpoints
  if (
    p === '/tts' || p.startsWith('/tts/') || p.endsWith('/tts') ||
    p === '/health' || p.endsWith('/health') ||
    p === '/imports' || p.startsWith('/imports/') || p.includes('/imports/') ||
    p === '/api' || p.startsWith('/api/') || p.includes('/api/')
  ) {
    return true;
  }

  // Never cache external AI / Gemini API calls
  if (url.hostname.includes('generativelanguage.googleapis.com')) {
    return true;
  }

  // Never cache cross-origin calls to a local/LAN server from a hosted PWA
  if (url.origin !== self.location.origin && !UI_CDN_HOSTS.has(url.hostname)) {
    return true;
  }

  return false;
}

self.addEventListener('install', (event) => {
  // Pre-cache core app shell strictly so an incomplete cache never activates; optional assets stay best-effort
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        CORE_ASSETS.map((asset) =>
          fetch(new Request(asset, { cache: 'reload' })).then((res) => {
            if (!res || !res.ok) {
              throw new Error(`Failed to precache core asset: ${asset} (${res ? res.status : 'no-response'})`);
            }
            return cache.put(asset, res);
          })
        )
      );
      await Promise.all(
        OPTIONAL_ASSETS.map((asset) =>
          fetch(new Request(asset, { cache: 'reload' }))
            .then((res) => {
              if (res && res.ok) return cache.put(asset, res);
            })
            .catch(() => {})
        )
      );
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && (event.data === 'SKIP_WAITING' || event.data.type === 'SKIP_WAITING')) {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('qabas-shell-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  let url;
  try {
    url = new URL(event.request.url);
  } catch {
    return;
  }

  // Handle Android Web Share Target POST (multipart/form-data JSON file)
  if (
    event.request.method === 'POST' &&
    url.origin === self.location.origin &&
    (url.pathname === '/share-target' || url.pathname.endsWith('/share-target'))
  ) {
    event.respondWith((async () => {
      try {
        const formData = await event.request.formData();
        const file = formData.get('file') || formData.get('files');
        let payloadText = '';
        let fileName = 'shared.json';
        if (file && typeof file.text === 'function') {
          payloadText = await file.text();
          if (file.name) fileName = String(file.name);
        } else {
          const sharedText = formData.get('text');
          if (typeof sharedText === 'string' && sharedText.trim()) {
            payloadText = sharedText.trim();
          }
        }
        if (payloadText) {
          const cache = await caches.open(SHARE_CACHE_NAME);
          await cache.put(
            SHARE_CACHE_KEY,
            new Response(payloadText, {
              headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'X-Qabas-Share-Filename': encodeURIComponent(fileName)
              }
            })
          );
        }
      } catch {}
      return Response.redirect('./?shared=1', 303);
    })());
    return;
  }

  if (isExcludedRequest(event.request, url)) return;

  // Exclude packs/manifest.json, pack JSONs, and packs/audio/*.mp3 from permanent SW cache
  // (MP3 blobs are stored directly once inside IndexedDB ttsCache by TTSEngine)
  if (url.origin === self.location.origin && isPacksDynamicOrAudio(url)) {
    event.respondWith(
      fetch(new Request(event.request, { cache: 'no-store' }))
        .catch(() => new Response('', { status: 503 }))
    );
    return;
  }

  const isLocalHost = self.location.hostname === '127.0.0.1' || self.location.hostname === 'localhost';

  // Same-origin app shell assets (and packs/audio-map.json)
  if (url.origin === self.location.origin) {
    const isNav = event.request.mode === 'navigate';

    const fetchAndCache = () =>
      fetch(event.request).then((res) => {
        if (res && res.ok && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return res;
      });

    const matchFallback = () =>
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(event.request, { ignoreSearch: true }).then((hit) => {
          if (hit) return hit;
          if (isNav) {
            return cache.match('./index.html').then((idx) => idx || cache.match('./'));
          }
          return Response.error();
        })
      );

    if (isLocalHost || isAudioMapRequest(url)) {
      // Network-first for audio-map and localhost edits, falling back to cache offline
      event.respondWith(fetchAndCache().catch(matchFallback));
    } else if (isNav || isCoreAssetRequest(url)) {
      // Cache-first tied to versioned CACHE_NAME so index.html and core JS/CSS never mismatch
      event.respondWith(
        caches.open(CACHE_NAME).then((cache) =>
          cache.match(event.request, { ignoreSearch: true }).then((cached) => {
            if (cached) return cached;
            return fetchAndCache().catch(matchFallback);
          })
        )
      );
    } else {
      // Network-first fallback to cache for other same-origin requests
      event.respondWith(fetchAndCache().catch(matchFallback));
    }
    return;
  }

  // Optional UI CDN runtime caching (Tailwind CDN & Google Fonts) so styling works offline after first visit
  if (UI_CDN_HOSTS.has(url.hostname)) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const net = fetch(event.request)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    );
  }
});
