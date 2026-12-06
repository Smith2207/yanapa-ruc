/* Service worker: guarda todo en el celular para que Yanapa RUC funcione sin señal (RNF-06).
 * Al cambiar cualquier archivo, subir el número de versión de CACHE. */
'use strict';

const CACHE = 'yanapa-v4';
const ARCHIVOS = [
  './',
  'index.html',
  'css/styles.css',
  'fonts/atkinson-latin.woff2',
  'js/engine.js',
  'js/app.js',
  'data/reglas.json',
  'data/cronograma.json',
  'data/fragmentos.json',
  'data/guia_ruc.json',
  'manifest.json',
  'icon.svg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Primero la red (datos al día si hay señal); si falla, lo guardado.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((resp) => {
        const copia = resp.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copia));
        return resp;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('index.html')))
  );
});
