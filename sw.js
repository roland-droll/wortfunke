// Erst aus dem Netz (neue Lektionen kommen sofort an), sonst aus dem Zwischenspeicher.
const CACHE = "wortfunke-v1";
const DATEIEN = ["./", "index.html", "app.js", "style.css", "kurs.json", "manifest.webmanifest", "icon.svg", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(DATEIEN))));

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request)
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
