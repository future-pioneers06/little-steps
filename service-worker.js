// Little Steps - Service Worker (Spike 1A, v2)
// Hanya menyimpan aset statis. Data dan panggilan ke backend TIDAK pernah disimpan.
const CACHE = "littlesteps-shell-v2";
const SHELL = ["./", "./index.html", "./config.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  // Satu file yang hilang tidak boleh menggagalkan seluruh instalasi.
  e.waitUntil(
    caches.open(CACHE).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  // Jangan menyentuh permintaan ke luar situs ini (termasuk backend Apps Script) dan non-GET.
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  // Network-first: selalu coba versi terbaru, cache hanya cadangan.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || Response.error()))
  );
});
