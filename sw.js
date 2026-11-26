// ============================================================
// sw.js — FLUJO E (cache del shell)
// Guarda el shell de la PWA y sirve la app sin conexión.
// Sin librerías y sin async/await.
// ============================================================

// E. El nombre es la versión: cámbialo para invalidar el cache viejo.
var CACHE = 'ubicacion-v7';

// E1. Shell: todo lo necesario para abrir la app sin red.
// Rutas relativas: funcionan en GitHub Pages (/pwa-geolocalizacion/).
var SHELL = [
  './',
  './index.html',
  './styles.css',
  './geo-helper.js',
  './app.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

// E1. INSTALL: precarga el shell y se activa de inmediato.
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(function (cache) {
        return cache.addAll(SHELL);
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

// E2. ACTIVATE: borra caches de otras versiones y toma el control.
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (nombres) {
        return Promise.all(
          nombres.map(function (nombre) {
            if (nombre !== CACHE) {
              return caches.delete(nombre);
            }
            return Promise.resolve(false);
          })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

// E3. FETCH: primero cache, luego red; si no está, guarda copia.
self.addEventListener('fetch', function (event) {
  var request = event.request;

  // E3. Solo GET: los POST no se cachean.
  if (request.method !== 'GET') {
    return;
  }

  event.respondWith(
    caches.match(request).then(function (cacheada) {
      // E3. Si está en cache, responde de ahí (funciona sin red).
      if (cacheada) {
        return cacheada;
      }

      return fetch(request)
        .then(function (respuesta) {
          // E3. Se guarda solo si es una respuesta propia y válida.
          if (respuesta && respuesta.status === 200 && respuesta.type === 'basic') {
            // clone(): el body se consume una sola vez.
            var copia = respuesta.clone();
            caches.open(CACHE).then(function (cache) {
              cache.put(request, copia);
            });
          }

          return respuesta;
        })
        .catch(function () {
          // E3. Sin red y es una navegación: se entrega el index del cache.
          if (request.mode === 'navigate') {
            return caches.match('./index.html');
          }

          return Response.error();
        });
    })
  );
});
