// Hauptdatei der App: Anmeldung, Reiter-Leiste und Laden der Daten
import { supabase, istEingerichtet } from './supabase.js';
import { ladeAlles, zeichneAlles } from './daten.js';
import { pruefeNeuenTag } from './heute.js';
import { esc } from './hilfen.js';
import './verwalten.js';
import './kalender.js';
import './todos.js';
import { zeigeReiter } from './reiter.js';
import { zeichnePush } from './push.js';

const $ = (id) => document.getElementById(id);

// ---------- Service Worker anmelden (für PWA und später Push) ----------
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}

// ---------- Anzeige je nach Anmeldung ----------
let nutzerId = null; // wer gerade angemeldet ist

async function zeigeApp(sitzung) {
  const angemeldet = Boolean(sitzung);
  $('anmeldung').hidden = angemeldet;
  $('app').hidden = !angemeldet;
  if (!angemeldet) {
    nutzerId = null;
    return;
  }
  $('konto-email').textContent = sitzung.user.email;
  if (sitzung.user.id !== nutzerId) {
    nutzerId = sitzung.user.id;
    zeigeReiter(location.hash.slice(1));
    await ersterStart();
  }
}

// Daten zum ersten Mal laden; bei Problemen einen Hinweis zeigen
async function ersterStart() {
  try {
    await ladeAlles();
    zeichneAlles();
    zeichnePush().catch((f) => console.error(f));
  } catch (fehler) {
    console.error(fehler);
    $('heute-inhalt').innerHTML = `
      <div class="karte">
        <p>Die Daten konnten nicht geladen werden.</p>
        <p class="gedaempft">Wurde das SQL aus <code>supabase/schritt3.sql</code> in Supabase ausgeführt?
        Sonst bitte Internetverbindung prüfen und die App neu öffnen.</p>
        <p class="klein gedaempft">Fehler: ${esc(fehler.message || fehler)}${fehler.code ? ' (' + esc(fehler.code) + ')' : ''}</p>
      </div>`;
  }
}

// Beim Zurückkehren in die App: neuer Tag? Und Daten neu laden (z. B. Änderungen vom iPad)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && nutzerId) {
    pruefeNeuenTag();
    ladeAlles().then(zeichneAlles).catch(() => {}); // ohne Internet: einfach alte Daten behalten
  }
});

// Jede Minute neu zeichnen, damit verpasste Todos rechtzeitig unter „Wichtig“ erscheinen
// (nicht während du gerade etwas eintippst)
setInterval(() => {
  if (nutzerId && !document.activeElement?.matches('input, select, textarea')) {
    pruefeNeuenTag();
    zeichneAlles();
  }
}, 60000);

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
  // Reagiert auf Anmelden, Abmelden und gespeicherte Sitzung beim Start.
  // setTimeout: Supabase empfiehlt, hier nicht direkt weitere Anfragen zu starten.
  supabase.auth.onAuthStateChange((_ereignis, sitzung) => setTimeout(() => zeigeApp(sitzung), 0));
}
