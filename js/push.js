// Einstellungen → Benachrichtigungen: Push auf diesem Gerät ein- und ausschalten
import { supabase } from './supabase.js';
import { VAPID_PUBLIC_KEY } from './config.js';
import { esc } from './hilfen.js';

const el = document.getElementById('push-bereich');

const unterstuetzt = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const istIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const vomHomeBildschirm = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// Öffentlichen Schlüssel (Base64-Text) in Bytes umwandeln
function alsBytes(text) {
  const b64 = (text + '='.repeat((4 - (text.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(b64), (z) => z.charCodeAt(0));
}

async function aktuellesAbo() {
  const reg = await navigator.serviceWorker.ready;
  return reg.pushManager.getSubscription();
}

// Abo in Supabase speichern (oder aktualisieren), damit die Edge Function weiß, wohin
async function speichereAbo(abo) {
  const j = abo.toJSON();
  const { error } = await supabase.from('push_abos').upsert({
    endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth,
    geraet: navigator.userAgent.slice(0, 200),
  }, { onConflict: 'endpoint' });
  if (error) throw error;
}

// ---------- Anzeige ----------
export async function zeichnePush(meldung = '') {
  let html;
  if (!unterstuetzt()) {
    html = istIOS() && !vomHomeBildschirm()
      ? '<p class="gedaempft">Öffne die App über das Symbol auf dem Home-Bildschirm, um Benachrichtigungen zu aktivieren.</p>'
      : '<p class="gedaempft">Dieses Gerät unterstützt keine Benachrichtigungen.</p>';
  } else if (Notification.permission === 'denied') {
    html = '<p class="gedaempft">Benachrichtigungen sind blockiert. Erlaube sie in den iPhone-Einstellungen unter Mitteilungen → Tracker.</p>';
  } else {
    const abo = await aktuellesAbo();
    if (abo) {
      await speichereAbo(abo).catch(() => {}); // sicherstellen, dass Supabase es kennt
      html = `
        <p>✓ Benachrichtigungen sind auf diesem Gerät aktiv.</p>
        <button type="button" class="knopf-haupt abstand-oben" data-push="test">Testnachricht senden</button>
        <button type="button" class="knopf-zweit" data-push="aus">Auf diesem Gerät ausschalten</button>`;
    } else {
      html = `
        <p class="gedaempft">Erinnerungen kommen nur auf Geräte, auf denen du sie hier aktivierst – also nur aufs iPhone.</p>
        <button type="button" class="knopf-haupt abstand-oben" data-push="an">Benachrichtigungen aktivieren</button>`;
    }
  }
  el.innerHTML = html + (meldung ? `<p class="klein abstand-oben" role="status">${meldung}</p>` : '');
}

// ---------- Bedienung ----------
el.addEventListener('click', async (e) => {
  const k = e.target.closest('[data-push]');
  if (!k) return;
  k.disabled = true;
  try {
    if (k.dataset.push === 'an') {
      // Erlaubnis fragen (iOS zeigt das Fenster nur nach einem Tipp auf einen Knopf)
      const erlaubnis = await Notification.requestPermission();
      if (erlaubnis !== 'granted') return zeichnePush('Ohne Erlaubnis kann die App keine Benachrichtigungen schicken.');
      const reg = await navigator.serviceWorker.ready;
      const abo = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: alsBytes(VAPID_PUBLIC_KEY) });
      await speichereAbo(abo);
      await zeichnePush('Aktiviert! Probier es mit „Testnachricht senden“ aus.');
    } else if (k.dataset.push === 'test') {
      const { error } = await supabase.from('test_nachrichten').insert({});
      if (error) throw error;
      await zeichnePush('Die Testnachricht kommt in spätestens einer Minute.');
    } else if (k.dataset.push === 'aus') {
      const abo = await aktuellesAbo();
      if (abo) {
        await supabase.from('push_abos').delete().eq('endpoint', abo.endpoint);
        await abo.unsubscribe();
      }
      await zeichnePush('Benachrichtigungen auf diesem Gerät ausgeschaltet.');
    }
  } catch (fehler) {
    console.error(fehler);
    await zeichnePush(`Das hat nicht geklappt: ${esc(fehler.message || fehler)}`).catch(() => {});
  }
});
