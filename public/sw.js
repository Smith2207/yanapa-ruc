/* Service worker: Yanapa RUC funciona sin señal después de la primera visita (RNF-06).
 * - Al instalarse, guarda la página y todos los archivos que ella usa (scripts, estilos, tipografías).
 * - La app le envía además la lista de lo que ya cargó, por si algo llegó antes de que él existiera.
 * - Archivos con huella (/_next/static/): primero la caché (nunca cambian). Lo demás: primero la red. */
'use strict';

const CACHE = 'yanapa-v24';
const PAGINAS = ['/', '/ia'];
const ARCHIVOS = ['/', '/ia', '/manifest.json', '/icon.svg', '/icon-192.png', '/icon-512.png'];

// Lee las páginas y devuelve las rutas de sus archivos estáticos
async function archivosDeLaPagina() {
  const listas = await Promise.all(PAGINAS.map(async (p) => {
    try {
      const html = await (await fetch(p, { cache: 'no-cache' })).text();
      return html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [];
    } catch (e) {
      return [];
    }
  }));
  return [...new Set(listas.flat())];
}

async function guardar(urls) {
  const c = await caches.open(CACHE);
  await Promise.all(urls.map(async (u) => {
    try {
      if (await c.match(u)) return;
      const r = await fetch(u);
      if (r.ok) await c.put(u, r);
    } catch (e) { /* sin señal ahora: se intentará en la próxima visita */ }
  }));
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(ARCHIVOS);
    await guardar(await archivosDeLaPagina());
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// La app avisa qué archivos cargó (solo se aceptan rutas del mismo sitio)
self.addEventListener('message', (e) => {
  if (!e.data || e.data.tipo !== 'guardar' || !Array.isArray(e.data.urls)) return;
  const propias = e.data.urls.filter((u) => typeof u === 'string' && u.startsWith('/') && !u.startsWith('//') && !u.includes('_rsc=')).slice(0, 200);
  e.waitUntil(guardar(propias));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // votos, avisos y cuenta van siempre a la red

  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((resp) => {
      if (resp.ok) { const copia = resp.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
      return resp;
    })));
    return;
  }

  e.respondWith(
    fetch(e.request)
      .then((resp) => {
        if (resp.ok) { const copia = resp.clone(); caches.open(CACHE).then((c) => c.put(e.request, copia)); }
        return resp;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === 'navigate' ? caches.match('/') : undefined)))
  );
});
