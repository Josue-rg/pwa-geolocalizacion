// ============================================================
// sw.js · Service Worker de la práctica
// Guarda el shell de la PWA y sirve la app sin conexión.
// Sin librerías y sin async/await.
// ============================================================

var CACHE = 'ubicacion-v6';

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

self.addEventListener('fetch', function (event) {
  var request = event.request;

  if (request.method !== 'GET') {
    return;
  }

  event.respondWith(
    caches.match(request).then(function (cacheada) {
      if (cacheada) {
        return cacheada;
      }

      return fetch(request)
        .then(function (respuesta) {
          // Solo guardamos respuestas propias y válidas.
          if (respuesta && respuesta.status === 200 && respuesta.type === 'basic') {
            var copia = respuesta.clone();
            caches.open(CACHE).then(function (cache) {
              cache.put(request, copia);
            });
          }

          return respuesta;
        })
        .catch(function () {
          // Si es una navegación sin red, devolvemos el inicio.
          if (request.mode === 'navigate') {
            return caches.match('./index.html');
          }

          return Response.error();
        });
    })
  );
});
