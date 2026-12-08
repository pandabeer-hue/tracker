// Service Worker
// Im Moment noch fast leer. Offline-Betrieb ist nicht nötig.
// In Schritt 6 kommen hier die Push-Nachrichten dazu.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
