/* 앱 화면은 항상 최신을 먼저 받고(네트워크 우선), 끊겼을 때만 저장본을 쓴다.
   CDN 라이브러리는 버전이 고정이라 저장본을 먼저 쓴다. DB·파일 요청은 건드리지 않는다. */
const CACHE = "his-v15";
const SHELL = ["./", "./index.html", "./supa.js", "./config.js", "./manifest.webmanifest", "./icon-192-v2.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())) });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    // 브라우저 HTTP 캐시(Pages는 10분)를 거치지 않고 서버에 새 버전이 있는지 매번 확인
    e.respondWith(fetch(r, { cache: "no-cache" }).then(res => {
      if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)) }
      return res;
    }).catch(() => caches.match(r).then(m => m || caches.match("./index.html"))));
    return;
  }
  if (/^(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com)$/.test(u.hostname)) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
      if (res.ok || res.type === "opaque") { const c = res.clone(); caches.open(CACHE).then(x => x.put(r, c)) }
      return res;
    })));
  }
});
