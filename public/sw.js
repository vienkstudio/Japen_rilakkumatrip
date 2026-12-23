/* 安裝成 APP 與離線使用。頁面與程式以網路為先，斷線才用上次存下的版本；
   帶 ?v= 的檔案內容不變，直接用快取；資料檔先給舊的、背景更新。底圖圖磚等外部網址不經手。 */
const CACHE = "atlas-1", PHOTOS = "atlas-photos-1", PAGE = "./atlas.html", MAX_PHOTOS = 300;
const EXTRA = ["./manifest.webmanifest", "./assets/prefectures.json", "./assets/vendor/maplibre-gl.css", "./assets/vendor/maplibre-gl.js", "./assets/vendor/leaflet-maplibre-gl.js"];

self.addEventListener("install", event => event.waitUntil((async () => {
  const cache = await caches.open(CACHE), res = await fetch(PAGE, {cache: "reload"});
  if (!res.ok) throw Error(res.status);
  const html = await res.clone().text();
  await cache.put(PAGE, res);
  const files = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map(m => m[1]);
  await Promise.allSettled([...new Set([...files, ...EXTRA])].map(f => cache.add(f)));
  await self.skipWaiting();
})()));

self.addEventListener("activate", event => event.waitUntil((async () => {
  for (const key of await caches.keys()) if (key !== CACHE && key !== PHOTOS) await caches.delete(key);
  await self.clients.claim();
})()));

const store = async (name, key, res) => {
  if (res.status !== 200 || res.type === "opaque") return;
  const cache = await caches.open(name);
  /* 同一檔案只留最新的 ?v= */
  for (const old of await cache.keys(key, {ignoreSearch: true})) await cache.delete(old);
  await cache.put(key, res);
  if (name === PHOTOS) { const keys = await cache.keys(); for (const k of keys.slice(0, Math.max(0, keys.length - MAX_PHOTOS))) await cache.delete(k); }
};

self.addEventListener("fetch", event => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || req.headers.has("range") || url.pathname.includes("/api/")) return;
  const root = new URL("./", self.registration.scope).pathname;
  if (!url.pathname.startsWith(root)) return;
  const path = url.pathname.slice(root.length);

  if (req.mode === "navigate") {
    if (path !== "" && path !== "atlas.html" && path !== "index.html") return;
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (path === "atlas.html" && res.ok) event.waitUntil(store(CACHE, new URL(PAGE, self.registration.scope).href, res.clone()));
        return res;
      } catch (e) {
        const hit = await caches.match(new URL(PAGE, self.registration.scope).href);
        if (hit) return hit;
        throw e;
      }
    })());
    return;
  }
  if (!path.startsWith("assets/") && path !== "manifest.webmanifest") return;
  const photo = /\.(jpe?g|webp|avif)$/i.test(path), code = /\.(js|css)$/i.test(path), versioned = url.searchParams.has("v");
  const name = photo ? PHOTOS : CACHE;
  event.respondWith((async () => {
    const hit = await caches.match(req);
    const network = () => fetch(req).then(res => { if (res.ok) event.waitUntil(store(name, req, res.clone())); return res; });
    if (hit && (photo || versioned)) return hit;
    if (hit && !code) { event.waitUntil(network().catch(() => {})); return hit; }
    try { return await network(); }
    catch (e) { const any = hit || await caches.match(req, {ignoreSearch: true}); if (any) return any; throw e; }
  })());
});
