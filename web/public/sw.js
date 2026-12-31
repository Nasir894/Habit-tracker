// Keeps the app working without a connection. Your own data already lives in the
// browser, so this only needs to store the pages and their files. Groups need a
// connection, and their data is never stored here.
const CACHE = "habit-tracker-v1";
const PAGES = [
  "/", "/habits", "/habits/view", "/blocks", "/goals", "/rewards", "/year", "/focus", "/groups", "/settings",
];

// A free host sleeps when nobody visits. It then takes up to a minute to wake
// and may show a page of its own, so nobody is kept waiting longer than this.
const PATIENCE = 2000;
const wait = () => new Promise((resolve) => setTimeout(resolve, PATIENCE));
const isOurs = (html) => html.includes("/_next/static/");

async function storePage(cache, path) {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) return;
  const html = await response.clone().text();
  if (!isOurs(html)) return;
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

  // Moving between pages. On an error Next.js opens the page itself, which is handled below.
  if (url.searchParams.has("_rsc")) {
    event.respondWith(Promise.race([fetch(request), wait()]).then((response) => response ?? Response.error()));
    return;
  }

  // Pages: newest version when the server answers in time, stored version when not.
  if (request.mode === "navigate") {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const stored = await cache.match(url.pathname);
        const fresh = fetch(request).then(async (response) => ({
          response,
          ours: isOurs(await response.clone().text()),
        }));
        event.waitUntil(
          fresh
            .then(({ response, ours }) => ours && response.ok && PAGES.includes(url.pathname) && storePage(cache, url.pathname))
            .catch(() => {}),
        );
        if (stored) {
          const quick = await Promise.race([fresh, wait()]).catch(() => undefined);
          return quick?.ours ? quick.response : stored;
        }
        try {
          return (await fresh).response;
        } catch {
          return (await cache.match("/")) ?? Response.error();
        }
      }),
    );
  }
});
