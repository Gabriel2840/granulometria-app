// Service worker — guarda o "app shell" para abrir mesmo sem internet.
// Os DADOS ficam por conta do Firestore (cache offline próprio); aqui só
// garantimos que os arquivos do app e a biblioteca de gráficos carreguem.

const CACHE = "granulometria-v1";
const SHELL = [
  "./",
  "./index.html",
  "./app.js",
  "./firebase-config.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "https://cdn.jsdelivr.net/npm/chart.js@4/dist/chart.umd.min.js"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;

  // NUNCA intercepta o tráfego do Firebase (precisa ir sempre à rede / cache próprio).
  const url = new URL(req.url);
  if (url.hostname.includes("firestore.googleapis.com") ||
      url.hostname.includes("firebaseio.com") ||
      url.hostname.includes("googleapis.com") ||
      url.hostname.includes("identitytoolkit") ||
      url.hostname.includes("gstatic.com")) {
    return; // deixa o navegador/Firebase cuidar
  }

  // App shell: cache-first, com atualização em segundo plano.
  e.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
