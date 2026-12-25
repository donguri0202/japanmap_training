// つながるときは最新を取り、つながらないときは保存ずみのファイルで動かす。
const CACHE = "chizu-sanpo-v6";
const FILES = ["./", "./index.html", "./css/style.css", "./data/map.js", "./data/prefs.js", "./data/transit.js", "./js/transit.js", "./data/tokyo.js", "./js/tokyo.js", "./js/map.js", "./js/progress.js", "./js/app.js", "./js/furigana.js", "./manifest.webmanifest", "./icons/icon-180.png", "./icons/icon-512.png"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("chizu-sanpo-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || Response.error())));
});
