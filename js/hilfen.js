// Kleine Hilfsfunktionen für Datum und Text.
// Ein Tag wird überall als Text 'JJJJ-MM-TT' gespeichert (z. B. '2026-12-08').

// Heutiger Tag in der Zeitzone Berlin
export function heute() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date());
}

// Tag + n Tage (n darf negativ sein)
export function plusTage(tag, n) {
  const d = new Date(tag + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Montag der Woche, in der der Tag liegt (Wochen beginnen am Montag)
export function wochenStart(tag) {
  const wochentag = (new Date(tag + 'T12:00:00Z').getUTCDay() + 6) % 7; // 0 = Montag
  return plusTage(tag, -wochentag);
}

// Tag schön auf Deutsch anzeigen, z. B. format(tag, { weekday: 'short' })
export function format(tag, optionen) {
  return new Date(tag + 'T12:00:00Z').toLocaleDateString('de-DE', { ...optionen, timeZone: 'UTC' });
}

// Text sicher ins HTML einsetzen (verhindert, dass Eingaben als HTML gelesen werden)
export function esc(text) {
  return String(text).replace(/[&<>"']/g, (z) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[z]
  ));
}

// Wert einer CSS-Variable aus style.css lesen, z. B. cssVar('--habit-1')
export function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
