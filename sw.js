// Erst aus dem Netz (neue Lektionen kommen sofort an), sonst aus dem Zwischenspeicher.
const CACHE = "wortfunke-v1";
const DATEIEN = ["./", "index.html", "app.js", "style.css", "kurs.json", "kurs-es.json", "kurs-fr.json", "kurs-it.json", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (e) => {
  self.skipWaiting(); // neue Fassung dieser Datei gilt sofort
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: "reload" })))));
});

self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }) // immer beim Server nachfragen, ob es Neues gibt
      .then((antwort) => {
        if (antwort.ok) {
          const kopie = antwort.clone();
          caches.open(CACHE).then((c) => c.put(e.request, kopie));
        }
        return antwort;
      })
      .catch(() => caches.match(e.request)),
  );
});
