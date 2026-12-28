/* service-worker.js — Intranet Negocios PWA */
const CACHE_NAME = 'intranet-v4';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json'
];

// Instalación: cachear assets estáticos
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Activación: limpiar caches viejos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// Fetch: network-first para Firebase, cache-first para assets
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Firebase y APIs externas → siempre red
  if (
    url.hostname.includes('firestore.googleapis.com') ||
    url.hostname.includes('firebase') ||
    url.hostname.includes('googleapis.com')
  ) {
    return; // sin interceptar
  }

  // Datos propios (Athlon, diario) → siempre red, nunca guardados
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) return;

  // La página → primero la red, así toma siempre la última versión (caché solo sin conexión)
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then((response) => {
      // Se renueva la copia para que sin conexión se vea la última versión abierta
      if (response.ok && response.type === 'basic') {
        const clone = response.clone();
        event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', clone)));
      }
      return response;
    }).catch(() => caches.match('/index.html')));
    return;
  }

  // Assets estáticos → cache-first
  event.respondWith(
    caches.match(event.request).then((cached) => {
      return (
        cached ||
        fetch(event.request).then((response) => {
          // Cachear nueva respuesta válida
          if (response && response.status === 200 && response.type === 'basic') {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, clone);
            });
          }
          return response;
        })
      );
    })
  );
});
