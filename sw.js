// 國立楊梅高中【AIGC 視覺設計課程】PWA Service Worker
// 支援 App Shell 離線快取與簡報圖片動態快取，並完整保留 MP4 影片 HTTP Range 串流支援

const SHELL_CACHE = 'ymhs-aigc-shell-v2';
const MEDIA_CACHE = 'ymhs-aigc-media-v1';

const APP_SHELL_FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/style.css',
  './js/app.js',
  './js/data/curriculum.js',
  './js/audio/soundManager.js',
  './js/scene/textures.js',
  './js/scene/characters.js',
  './js/scene/classroom.js',
  './js/vendor/three.module.min.js',
  './js/vendor/OrbitControls.js',
  './js/vendor/Tone.js',
  './assets/icons/favicon.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-512.png',
  './ymhs校徽.png',
  './課程Logo.png',
  './課程表.pdf',
  './Images/1-1(1).png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => {
      return Promise.allSettled(
        APP_SHELL_FILES.map((url) => cache.add(encodeURI(url)))
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== MEDIA_CACHE)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  // 對於帶有 Range 標頭的影音串流或大型 MP4 / 大型教材 PDF，交由瀏覽器原生串流處理
  const url = new URL(request.url);
  const decodedPath = decodeURIComponent(url.pathname);
  if (
    request.headers.has('range') ||
    decodedPath.endsWith('.mp4') ||
    decodedPath.endsWith('AIGC與視覺設計教材.pdf')
  ) {
    return;
  }

  // 簡報投影片圖片採用 Cache-First 搭配背景更新，兼顧翻頁速度與離線複習
  if (decodedPath.includes('/Images/') && decodedPath.endsWith('.png')) {
    event.respondWith(
      caches.open(MEDIA_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response && response.status === 200) {
            cache.put(request, response.clone());
          }
          return response;
        } catch (err) {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // App Shell 資源採用 Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.status === 200 && url.origin === self.location.origin) {
            const clone = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
