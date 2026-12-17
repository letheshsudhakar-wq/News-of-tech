const sample =
  new URL(self.location.href).searchParams.get("edition") === "sample";
const version = "not-public-v4-" + (sample ? "sample" : "public");
const article = /^\/article\/[a-zA-Z0-9_-]+$/;
const asset = /^\/(?:_next\/static\/|images\/)/;
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(version)
      .then((c) =>
        c.addAll(["/offline.html", "/press-192.png", "/press-512.png"]),
      ),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("not-public-") && key !== version)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
// Explicitly warm only anonymous documents and immutable assets, including first visits.
self.addEventListener("message", (event) => {
  if (
    !sample &&
    event.data?.type === "published" &&
    article.test(event.data.path)
  ) {
    const { path, story } = event.data;
    event.waitUntil(
      caches.open(version).then(async (cache) => {
        const key = "/offline-story" + path;
        await cache.put(
          key,
          Response.json({ ...story, cached: new Date().toISOString() }),
        );
        const keys = (await cache.keys()).filter((r) =>
          new URL(r.url).pathname.startsWith("/offline-story/"),
        );
        for (const old of keys.slice(0, -30)) await cache.delete(old);
      }),
    );
    return;
  }
  if (event.data?.type !== "warm") return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await Promise.allSettled(
        event.data.paths.map(async (path) => {
          const url = new URL(path, self.location.origin);
          if (url.origin !== self.location.origin || url.search) return;
          const doc = article.test(url.pathname);
          if (doc && !sample) return;
          if (!doc && !asset.test(url.pathname)) return;
          if (!doc && (await cache.match(url))) return;
          const res = await fetch(url, { credentials: "omit" });
          if (
            !res.ok ||
            res.redirected ||
            /private|no-store/i.test(res.headers.get("cache-control") || "")
          )
            return;
          if (doc && !res.headers.get("content-type")?.includes("text/html"))
            return;
          await cache.put(url, res);
        }),
      );
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const r = event.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== self.location.origin ||
    r.headers.has("RSC") ||
    r.headers.has("Authorization")
  )
    return;
  if (r.mode === "navigate") {
    const network = fetch(r);
    if (sample && article.test(u.pathname) && !u.search)
      event.waitUntil(
        network
          .then(async (res) => {
            const policy = res.headers.get("cache-control") || "";
            if (
              !res.ok ||
              res.redirected ||
              !res.headers.get("content-type")?.includes("text/html") ||
              !/public|s-maxage/i.test(policy) ||
              /private|no-store/i.test(policy)
            )
              return;
            const copy = res.clone();
            await (await caches.open(version)).put(u.pathname, copy);
          })
          .catch(() => {}),
      );
    event.respondWith(
      network.catch(async () => {
        const cache = await caches.open(version);
        const copy =
          sample && article.test(u.pathname) && (await cache.match(u.pathname));
        if (!copy) return cache.match("/offline.html");
        const html = await copy.text();
        const headers = new Headers(copy.headers);
        headers.delete("content-encoding");
        headers.delete("content-length");
        return new Response(html.replace("<body", '<body data-cached="true"'), {
          headers,
        });
      }),
    );
  } else if (asset.test(u.pathname) && !u.search) {
    event.respondWith(
      (async () => {
        const c = await caches.open(version);
        return (
          (u.pathname.startsWith("/_next/static/") && (await c.match(r))) ||
          fetch(r).catch(() => c.match(r))
        );
      })(),
    );
  }
});
