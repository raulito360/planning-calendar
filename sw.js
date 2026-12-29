// Opens the calendar offline: answers from the saved copy and refreshes it in the background.
// Only this app's own files are saved. Calendar data and GitHub requests never pass through here.
importScripts('weather.js');
const CACHE = 'planning-calendar';
const FILES = ['./', 'weather.js', 'manifest.json', 'fonts/gabarito.woff2', 'fonts/atkinson.woff2', 'icon.png', 'icons/icon-512.png', 'icons/icon-maskable.png', 'icons/apple-touch-icon.png'];
const URLS = FILES.map(f => new URL(f, self.registration.scope).href), HOME = URLS[0];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(URLS.map(u => new Request(u, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function refresh(url) {
  const c = await caches.open(CACHE), old = await c.match(url), r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) return r;
  if (url === HOME && old) {
    const [a, b] = await Promise.all([old.text(), r.clone().text()]);
    await c.put(url, r.clone());
    if (a !== b) for (const w of await self.clients.matchAll()) w.postMessage('updated');
  } else await c.put(url, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url); u.search = u.hash = '';
  const url = u.href === HOME + 'index.html' ? HOME : u.href;
  if (!URLS.includes(url)) return;
  e.respondWith((async () => {
    const old = await (await caches.open(CACHE)).match(url), fresh = refresh(url);
    if (!old) return fresh;
    e.waitUntil(fresh.catch(() => { }));
    return old;
  })());
});

// A reminder from push/worker.js. Phones insist that something is shown every time.
// A brief says which day it's about, so the forecast can be fetched fresh as it arrives.
async function weather(day) {
  try { const r = await (await caches.open('planning-weather')).match(new URL('weather-place', self.registration.scope).href); return r ? await forecast(await r.json(), day) : ''; } catch (x) { return ''; }
}
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) { }
  e.waitUntil((async () => {
    const sky = /^\d{4}-\d\d-\d\d$/.test(d.on) ? await weather(d.on) : '';
    await self.registration.showNotification(d.title || 'Planning Calendar', { body: [sky, d.body || 'Something is coming up.'].filter(Boolean).join('\n'), icon: 'icons/icon-512.png', tag: d.tag });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(ws => ws.length ? ws[0].focus() : self.clients.openWindow('./')));
});
