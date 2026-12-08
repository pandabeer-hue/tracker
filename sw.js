// Service Worker
// Offline-Betrieb ist nicht nötig. Er sorgt für frische Dateien und zeigt Push-Nachrichten an.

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

// Push-Nachricht empfangen → als Mitteilung anzeigen
self.addEventListener('push', (event) => {
  let daten = {};
  try { daten = event.data ? event.data.json() : {}; } catch { daten = { text: event.data?.text() }; }
  event.waitUntil(self.registration.showNotification(daten.titel || 'Tracker', {
    body: daten.text || '',
    icon: 'icons/icon-192.png',
  }));
});

// Auf die Mitteilung getippt → App öffnen
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const fenster = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (fenster.length > 0) return fenster[0].focus();
    return self.clients.openWindow('./#heute');
  })());
});
