const CACHE = "alp-shell-v2";
const SCOPE = self.registration.scope;
const SHELL_URLS = [
  new URL("./", SCOPE).toString(),
  new URL("./logo.png", SCOPE).toString(),
  new URL("./logo.svg", SCOPE).toString(),
  new URL("./favicon.svg", SCOPE).toString(),
];
const APP_SHELL = SHELL_URLS[0];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        Promise.all(
          SHELL_URLS.map((u) =>
            fetch(u, { cache: "reload" })
              .then((res) => (res.ok ? c.put(u, res) : undefined))
              .catch(() => undefined)
          )
        )
      )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.includes("/api/")) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then(
          (r) =>
            r ||
            (req.mode === "navigate" ? caches.match(APP_SHELL) : undefined)
        )
      )
  );
});
