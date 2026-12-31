// Keeps the app working without a connection. Your own data already lives in the
// browser, so this only needs to store the pages and their files. Groups need a
// connection, and their data is never stored here.
const CACHE = "habit-tracker-v1";
const PAGES = [
  "/", "/habits", "/habits/view", "/blocks", "/goals", "/rewards", "/year", "/focus", "/groups", "/settings",
];

async function storePage(cache, path) {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) return;
  const html = await response.clone().text();
  await cache.put(path, response);
  const files = new Set(html.match(/\/_next\/static\/[^"'\\\s<>)]+/g) ?? []);
  await Promise.all(
    [...files].map(async (file) => {
      if (!(await cache.match(file))) await cache.add(file).catch(() => {});
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.allSettled(PAGES.map((path) => storePage(cache, path))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Built files have a unique name per version, so a stored copy is always right.
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const stored = await cache.match(request);
        if (stored) return stored;
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      }),
    );
    return;
  }

  // Pages: newest version when online, stored version when not.
  if (request.mode === "navigate") {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        try {
          const response = await fetch(request);
          if (response.ok && PAGES.includes(url.pathname)) {
            event.waitUntil(storePage(cache, url.pathname));
          }
          return response;
        } catch {
          return (await cache.match(url.pathname)) ?? (await cache.match("/")) ?? Response.error();
        }
      }),
    );
  }
});
