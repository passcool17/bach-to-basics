/// <reference lib="webworker" />
// Service worker: precache the app, keep navigations on an index.html that matches this build.
//
// GitHub Pages caches files for 10 minutes, and its CDN can serve the previous
// index.html for a while after a deploy while sw.js and the hashed assets are
// already new. The old Workbox setup then precached that old index.html under the
// new revision: the page asked for old bundles that no longer exist (blank page),
// and later navigations kept getting it from the precache.
// So an index.html is only used if the bundles it references belong to this build.
//
// The precache keeps the Workbox format (same cache name, same ?__WB_REVISION__ keys)
// so profiles coming from the previous Workbox service worker keep their cached files.

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision: string | null } | string>;
};

type Entry = { url: string; revision: string | null };

const manifest: Entry[] = self.__WB_MANIFEST.map((e) =>
  typeof e === "string" ? { url: e, revision: null } : e
);
const PRECACHE = "workbox-precache-v2-" + self.registration.scope;
const SAMPLES = "piano-samples";
const REMOTE_SAMPLES = "smplr-samples";

const absolute = (url: string) => new URL(url, self.registration.scope).href;
const cacheKey = (e: Entry) => {
  const u = new URL(e.url, self.registration.scope);
  if (e.revision) u.searchParams.set("__WB_REVISION__", e.revision);
  return u.href;
};
const buildAssets = new Set(
  manifest
    .map((e) => e.url)
    .filter((u) => /assets\/[^/]+\.(js|css)$/.test(u))
    .map((u) => u.replace(/^.*assets\//, "assets/"))
);
const precached = new Map(manifest.map((e) => [absolute(e.url), e]));

// Set on install when this worker replaces an older one (activate runs in the same worker).
let hadPreviousWorker = false;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE);
      for (const entry of manifest) {
        const key = cacheKey(entry);
        const url = absolute(entry.url);
        const isIndex = new URL(url).pathname.endsWith("/index.html");
        if (!isIndex && entry.revision && (await cache.match(key))) continue;
        const res = await fetch(
          new Request(url, {
            cache: entry.revision ? "reload" : "default",
            credentials: "same-origin",
          })
        );
        if (!res.ok) throw new Error("precache failed: " + url + " " + res.status);
        if (isIndex && !matchesBuild(await res.clone().text())) {
          const fresh = await fetchFreshIndex();
          if (!fresh || !matchesBuild(await fresh.clone().text())) {
            // Keep the previous service worker, which is still consistent, rather than install a broken one.
            throw new Error("index.html does not match this build");
          }
          await cache.put(key, fresh);
          continue;
        }
        await cache.put(key, res);
      }
      hadPreviousWorker = !!self.registration.active;
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE);
      const expected = new Set(manifest.map(cacheKey));
      for (const req of await cache.keys()) {
        if (!expected.has(req.url)) await cache.delete(req);
      }
      for (const name of await caches.keys()) {
        if (
          name.includes("-precache-") &&
          name.includes(self.registration.scope) &&
          name !== PRECACHE
        )
          await caches.delete(name);
      }
      await self.clients.claim();
      if (hadPreviousWorker) await reloadOldClients();
    })()
  );
});

// Pages loaded from the fixed build reload themselves (not while a song plays).
// Pages from an older build have no such code: reload them here, once, unless they say a song is playing.
async function reloadOldClients() {
  const clients = await self.clients.matchAll({ type: "window" });
  await Promise.all(
    clients.map(
      (client) =>
        new Promise<void>((resolve) => {
          const channel = new MessageChannel();
          const timer = setTimeout(() => resolve(), 1500);
          channel.port1.onmessage = (event) => {
            clearTimeout(timer);
            const data = event.data || {};
            if (data.fixed && data.busy) {
              resolve();
              return;
            }
            if (data.fixed) {
              resolve();
              return;
            }
            resolve();
          };
          try {
            client.postMessage({ type: "ph37-sw-updated" }, [channel.port2]);
          } catch {
            clearTimeout(timer);
            resolve();
            return;
          }
          // No reply means an older build: reload that page once.
          const fallback = setTimeout(() => {
            client.navigate(client.url).catch(() => undefined);
          }, 1600);
          channel.port1.addEventListener("message", () => clearTimeout(fallback));
          void timer;
        })
    )
  );
}

function referencedAssets(html: string): string[] {
  return [...html.matchAll(/assets\/index-[A-Za-z0-9_-]+\.(?:js|css)/g)].map((m) => m[0]);
}

function matchesBuild(html: string): boolean {
  const refs = referencedAssets(html);
  return refs.length > 0 && refs.every((r) => buildAssets.has(r));
}

async function fetchFreshIndex(): Promise<Response | null> {
  const base = new URL("index.html", self.registration.scope).href;
  const bust = new URL(base);
  bust.searchParams.set("__ph_fresh", Date.now().toString(36));
  for (const url of [bust.href, base]) {
    try {
      const res = await fetch(url, { cache: "reload", credentials: "same-origin" });
      if (res.ok && (res.headers.get("content-type") || "").includes("text/html")) return res;
    } catch {
      /* offline */
    }
  }
  return null;
}

async function precachedIndex(): Promise<Response | undefined> {
  const entry = manifest.find((e) => e.url === "index.html" || e.url.endsWith("/index.html"));
  if (!entry) return undefined;
  const cache = await caches.open(PRECACHE);
  return cache.match(cacheKey(entry));
}

async function storeIndex(response: Response) {
  const entry = manifest.find((e) => e.url === "index.html" || e.url.endsWith("/index.html"));
  if (!entry) return;
  const cache = await caches.open(PRECACHE);
  await cache.put(cacheKey(entry), response);
}

const isHtml = (res: Response) =>
  res.ok && (res.headers.get("content-type") || "").includes("text/html");

async function handleNavigation(request: Request): Promise<Response> {
  // Online: network first, bypassing the HTTP cache.
  let network: Response | null = null;
  try {
    const res = await fetch(request, { cache: "no-cache" });
    if (isHtml(res)) {
      if (matchesBuild(await res.clone().text())) {
        await storeIndex(res.clone()).catch(() => undefined);
        return res;
      }
      network = res;
    } else if (res.ok) {
      return res;
    }
  } catch {
    /* offline */
  }
  // The network copy is from another build (stale CDN): try a cache-busted fetch.
  if (network) {
    const fresh = await fetchFreshIndex();
    if (fresh && matchesBuild(await fresh.clone().text())) {
      await storeIndex(fresh.clone()).catch(() => undefined);
      return fresh;
    }
  }
  const cached = await precachedIndex();
  if (cached && matchesBuild(await cached.clone().text())) return cached;
  if (cached || network) {
    const fresh = await fetchFreshIndex();
    if (fresh && matchesBuild(await fresh.clone().text())) {
      await storeIndex(fresh.clone()).catch(() => undefined);
      return fresh;
    }
  }
  // Nothing consistent available: serve what we have rather than an error page.
  return cached ?? network ?? Response.error();
}

async function cacheFirst(request: Request, entry: Entry): Promise<Response> {
  const cache = await caches.open(PRECACHE);
  const hit = await cache.match(cacheKey(entry));
  if (hit) return hit;
  return fetch(request);
}

async function staleWhileRevalidate(
  request: Request,
  cacheName: string,
  maxEntries: number
): Promise<Response> {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request, { ignoreVary: true });
  const update = fetch(request)
    .then(async (res) => {
      if (res.ok && res.status === 200) {
        await cache.put(request, res.clone());
        const keys = await cache.keys();
        for (let i = 0; i < keys.length - maxEntries; i++) await cache.delete(keys[i]);
      }
      return res;
    })
    .catch(() => null);
  if (hit) return hit;
  const res = await update;
  return res ?? Response.error();
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (request.mode === "navigate") {
    if (/^\/api/.test(url.pathname)) return;
    event.respondWith(handleNavigation(request));
    return;
  }
  if (url.origin === self.location.origin) {
    if (url.pathname.includes("/piano-samples/")) {
      event.respondWith(staleWhileRevalidate(request, SAMPLES, 600));
      return;
    }
    const clean = new URL(url.href);
    clean.search = "";
    const entry = precached.get(clean.href);
    if (entry) event.respondWith(cacheFirst(request, entry));
    return;
  }
  if (/^https:\/\/(smpldsnds|gleitz|danigb)\.github\.io\//.test(url.href)) {
    event.respondWith(staleWhileRevalidate(request, REMOTE_SAMPLES, 500));
  }
});
