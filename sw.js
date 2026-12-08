// Service Worker
// Offline-Betrieb ist nicht nötig. In Schritt 6 kommen hier die Push-Nachrichten dazu.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// Eigene Dateien (HTML, CSS, JS) immer beim Server nachfragen, ob es eine neue Version gibt.
// So passen nach einem Update alle Dateien zusammen (kein Mix aus alt und neu).
self.addEventListener('fetch', (event) => {
  const anfrage = event.request;
  if (anfrage.method !== 'GET' || new URL(anfrage.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(anfrage, { cache: 'no-cache' }).catch(() => fetch(anfrage))
  );
});
