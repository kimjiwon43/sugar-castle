const CACHE = 'sugar-castle-pwa-v65-1';
const ROOT = new URL(self.registration.scope);
const VERSIONED = ['main.js','stages.js','strings.js','audio.js','tutorial.js','nav.js','melt.js','stars.js','cpu-renderer.js','metrics.js','story.css','story.js','cinema.js','homecoming.js','journey.js','reward.js'];
const STATIC = ['cottage.jpg','reunion.png','embrace.jpg','homecoming.mp3','dream.jpg','dream.mp3','bunny.png','manifest.webmanifest','icon-192.png','promo/icon-512x512.png','privacy.html'];
const APP = ['', 'index.html', ...VERSIONED.map(name => name + '?v=65'), ...STATIC];
const absolute = value => new URL(value, ROOT).href;
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(APP.map(absolute))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('sugar-castle-pwa-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  const path = url.pathname.slice(ROOT.pathname.length);
  const isAppNavigation = request.mode === 'navigate' && (path === '' || path === 'index.html');
  const isFile = (STATIC.includes(path) && url.search === '') || (VERSIONED.includes(path) && /^(\?v=\d+)?$/.test(url.search));
  if (!isAppNavigation && !isFile) return;
  const key = isAppNavigation && !url.search ? absolute('') : request;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic' && (isFile || !url.search)) await cache.put(key, response.clone()).catch(() => {});
      return response;
    } catch (error) {
      const cached = await cache.match(key);
      if (cached) return cached;
      if (isAppNavigation) {
        const shell = await cache.match(absolute(''));
        if (shell) return shell;
      }
      throw error;
    }
  })());
});
