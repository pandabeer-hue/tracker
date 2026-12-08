// Hauptdatei der App: Anmeldung und Reiter-Leiste
import { supabase, istEingerichtet } from './supabase.js';

const $ = (id) => document.getElementById(id);

// ---------- Service Worker anmelden (für PWA und später Push) ----------
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}

// ---------- Reiter wechseln ----------
const REITER = ['heute', 'kalender', 'todos', 'einstellungen'];

function zeigeReiter(name) {
  if (!REITER.includes(name)) name = 'heute';
  for (const r of REITER) $(r).hidden = r !== name;
  document.querySelectorAll('.reiter').forEach((knopf) => {
    if (knopf.dataset.ziel === name) knopf.setAttribute('aria-current', 'page');
    else knopf.removeAttribute('aria-current');
  });
  history.replaceState(null, '', '#' + name); // merkt sich den Reiter
  window.scrollTo(0, 0);
}

document.querySelectorAll('.reiter').forEach((knopf) => {
  knopf.addEventListener('click', () => zeigeReiter(knopf.dataset.ziel));
});

// ---------- Datum auf „Heute“ (Zeitzone Berlin) ----------
$('datum-heute').textContent = new Date().toLocaleDateString('de-DE', {
  weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Berlin',
});

// ---------- Anzeige je nach Anmeldung ----------
function zeigeApp(sitzung) {
  const angemeldet = Boolean(sitzung);
  $('anmeldung').hidden = angemeldet;
  $('app').hidden = !angemeldet;
  if (angemeldet) {
    $('konto-email').textContent = sitzung.user.email;
    zeigeReiter(location.hash.slice(1));
  }
}

// ---------- Anmelden ----------
$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const knopf = e.submitter;
  knopf.disabled = true;
  $('login-fehler').textContent = '';

  const { error } = await supabase.auth.signInWithPassword({
    email: $('email').value.trim(),
    password: $('passwort').value,
  });

  knopf.disabled = false;
  if (error) $('login-fehler').textContent = 'Anmeldung fehlgeschlagen. Bitte E-Mail und Passwort prüfen.';
});

// ---------- Abmelden ----------
$('abmelden').addEventListener('click', () => supabase.auth.signOut());

// ---------- Start ----------
if (!istEingerichtet) {
  $('nicht-eingerichtet').hidden = false;
} else {
  // Reagiert auf Anmelden, Abmelden und gespeicherte Sitzung beim Start
  supabase.auth.onAuthStateChange((_ereignis, sitzung) => zeigeApp(sitzung));
}
