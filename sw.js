const CACHE_NAME = "eng2-writing-pwa-v1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./apple-touch-icon.png",
  "./icon-192.png",
  "./icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((resp) => {
        if (resp && resp.status === 200) {
          const clone = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return resp;
      });
    })
  );
});

self.addEventListener("message", async (event) => {
  const data = event.data || {};
  if (data.type !== "CACHE_ALL_AUDIO" || !Array.isArray(data.urls)) return;
  const cache = await caches.open(CACHE_NAME);
  const urls = data.urls;
  let done = 0;
  const total = urls.length;
  const notify = async () => {
    const clients = await self.clients.matchAll();
    clients.forEach((c) => c.postMessage({ type: "CACHE_PROGRESS", done, total }));
  };

  const batchSize = 12;
  for (let i = 0; i < urls.length; i += batchSize) {
    const batch = urls.slice(i, i + batchSize);
    await Promise.all(batch.map(async (u) => {
      try {
        const hit = await cache.match(u);
        if (!hit) {
          const resp = await fetch(u);
          if (resp && resp.ok) await cache.put(u, resp);
        }
      } catch (e) {}
      done += 1;
    }));
    await notify();
  }
});
