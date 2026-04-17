// SuperObra Service Worker v2.0
// FIX: addAll() con CDN fallaba completo si no había internet.
// Solución: cachear assets críticos (locales) por separado;
// el CDN de jsPDF se intenta cachear pero su fallo NO rompe install.

const CACHE = 'superobra-v2';
const CRITICAL = ['./', './index.html'];   // assets locales, siempre disponibles
const OPTIONAL  = [                         // CDN — se intenta, fallo es tolerable
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
];

self.addEventListener('install', function(e){
  e.waitUntil(
    caches.open(CACHE)
      .then(function(cache){
        // Primero cacheamos lo crítico (esto SÍ puede fallar el install si falla)
        return cache.addAll(CRITICAL).then(function(){
          // Luego intentamos el CDN; si falla, simplemente lo ignoramos
          return Promise.allSettled(
            OPTIONAL.map(function(url){ return cache.add(url); })
          );
        });
      })
      .then(function(){ return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys()
      .then(function(keys){
        return Promise.all(
          keys.filter(function(k){ return k !== CACHE; })
              .map(function(k){ return caches.delete(k); })
        );
      })
      .then(function(){ return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(e){
  if(e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(function(cached){
      if(cached) return cached;
      // No está en caché: intentar red y guardar respuesta válida
      return fetch(e.request).then(function(res){
        if(!res || res.status !== 200 || res.type === 'error') return res;
        var clone = res.clone();
        caches.open(CACHE).then(function(c){ c.put(e.request, clone); });
        return res;
      }).catch(function(){
        // Sin red y sin caché: devolver index.html para navegación
        if(e.request.destination === 'document'){
          return caches.match('./index.html');
        }
      });
    })
  );
});
