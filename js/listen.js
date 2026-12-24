// Eigene Listen im Reiter Todos: Übersicht (Kacheln), eine geöffnete Liste und „Sortieren“.
import {
  d, aktion, zeichneAlles, oberpunkteVon, kinderVon, eintragSichtbar, offeneEintraege,
  neueListe, aendereListe, loescheListe, neuerEintrag, schalteEintrag, ordneNeu, verschiebeEintrag,
} from './daten.js';
import { oeffneDetails, infoHinweise } from './details.js';
import { esc, cssVar } from './hilfen.js';

const el = document.getElementById('todos-inhalt');
const $ = (id) => document.getElementById(id);

let offeneListe = null;  // id der geöffneten Liste (null = Übersicht)
let sortieren = false;   // Modus „Sortieren“ an?
let einruecken = false;  // neuer Punkt als Unterpunkt des letzten Überpunkts?

export const istListeOffen = () => Boolean(offeneListe && d.listen.some((l) => l.id === offeneListe));

// ---------- Übersicht: Kacheln ----------
export function listenUebersicht() {
  return `
    <div class="kacheln">
      ${d.listen.map((l) => {
        const offen = offeneEintraege(l.id);
        const mitDatum = offen.filter((e) => e.datum).length;
        const text = offen.length
          ? `${offen.length} offen${mitDatum ? ` · ${mitDatum} mit Datum` : ''}`
          : d.eintraege.some((e) => e.liste_id === l.id) ? 'alles erledigt' : 'leer';
        return `
        <button type="button" class="kachel" data-liste-oeffnen="${l.id}">
          <span class="emoji-kreis" style="--f:${l.farbe}" aria-hidden="true">${esc(l.emoji)}</span>
          <span class="kachel-text"><b>${esc(l.name)}</b><span class="klein gedaempft">${text}</span></span>
        </button>`;
      }).join('')}
      <button type="button" class="kachel neu" data-liste-anlegen>+ Neue Liste</button>
    </div>`;
}

// ---------- Eine geöffnete Liste ----------
export function listenSeite() {
  const liste = d.listen.find((l) => l.id === offeneListe);
  const oben = oberpunkteVon(liste.id).filter(eintragSichtbar);
  const letzterUeber = oben[oben.length - 1];
  return `
    <div class="listen-kopf">
      <button type="button" class="zurueck" data-listen-zurueck>‹ Listen</button>
      ${sortieren
        ? '<button type="button" class="kopf-knopf" data-sortieren-ende>Fertig</button>'
        : '<button type="button" class="mehr-knopf" data-listen-menue aria-label="Mehr: Sortieren, Bearbeiten, Löschen">···</button>'}
    </div>
    <div class="titel-zeile">
      <span class="emoji-kreis" style="--f:${liste.farbe}" aria-hidden="true">${esc(liste.emoji)}</span>
      <h2 class="listen-titel">${sortieren ? 'Sortieren' : esc(liste.name)}</h2>
    </div>
    ${sortieren ? '<p class="hinweis">Am Griff ≡ ziehen zum Verschieben. ⇥ macht einen Punkt zum Unterpunkt, ⇤ wieder zum Überpunkt.</p>' : ''}
    <div class="karte listen-karte">
      ${oben.length ? '' : '<p class="gedaempft">Noch leer. Tippe unten den ersten Punkt ein.</p>'}
      <div class="eintraege">${oben.map((e, i) => block(e, i)).join('')}</div>
      ${sortieren ? '' : `
        <form class="punkt-eingabe" data-eintrag-neu>
          <button type="button" class="knopf-klein einrueck-knopf" data-einruecken-umschalten
            aria-pressed="${einruecken && Boolean(letzterUeber)}" ${letzterUeber ? '' : 'disabled'}
            aria-label="Als Unterpunkt einrücken">⇥</button>
          <input type="text" enterkeyhint="enter" aria-label="Neuer Punkt" required
            placeholder="${einruecken && letzterUeber ? `Unterpunkt von „${esc(letzterUeber.text)}“ …` : 'Neuer Punkt …'}">
          <button type="submit" class="knopf-plus" aria-label="Hinzufügen">+</button>
        </form>`}
    </div>`;
}

// Ein Überpunkt mit seinen Unterpunkten
function block(e, nr) {
  const kinder = kinderVon(e.id).filter(eintragSichtbar);
  const farbe = e.farbe || cssVar('--farbe-linie');
  const fertig = kinder.filter((k) => k.erledigt_am).length;
  return `
    <div class="eintrag-block" data-ziehbar="${e.id}" style="--f:${farbe}">
      ${zeile(e, { ueber: kinder.length > 0, fortschritt: kinder.length ? `${fertig}/${kinder.length}` : '',
        einrueckbar: nr > 0 && kinder.length === 0 })}
      ${kinder.length ? `<div class="kinder">${kinder.map((k) => zeile(k, { kind: true })).join('')}</div>` : ''}
    </div>`;
}

// Eine Zeile: normal mit Kästchen, im Sortier-Modus mit Griff und ⇤/⇥
function zeile(e, { ueber = false, kind = false, fortschritt = '', einrueckbar = false }) {
  const klassen = `eintrag-zeile ${ueber ? 'ueber' : ''} ${kind ? 'kind' : ''} ${e.erledigt_am ? 'erledigt' : ''}`;
  if (sortieren) {
    return `
      <div class="${klassen}" ${kind ? `data-ziehbar="${e.id}"` : ''}>
        <span class="griff" data-griff aria-hidden="true">≡</span>
        <span class="eintrag-text"><span class="t">${esc(e.text)}</span></span>
        ${kind
          ? `<button type="button" class="knopf-klein ebene" data-ausruecken="${e.id}" aria-label="${esc(e.text)} zum Überpunkt machen">⇤</button>`
          : `<button type="button" class="knopf-klein ebene" data-einruecken="${e.id}" ${einrueckbar ? '' : 'disabled'}
              aria-label="${esc(e.text)} zum Unterpunkt machen">⇥</button>`}
      </div>`;
  }
  return `
    <div class="${klassen}">
      <input type="checkbox" class="haken" data-eintrag-haken="${e.id}" ${e.erledigt_am ? 'checked' : ''}
        aria-label="Erledigt: ${esc(e.text)}">
      <button type="button" class="eintrag-text" data-eintrag-details="${e.id}">
        <span class="t">${esc(e.text)}</span>
        ${infoHinweise(e)}
      </button>
      ${fortschritt ? `<span class="fortschritt">${fortschritt}</span>` : ''}
    </div>`;
}

// ---------- Bedienung ----------
function oeffne(id) {
  offeneListe = id;
  sortieren = false;
  einruecken = false;
  zeichneAlles();
  window.scrollTo(0, 0);
}

el.addEventListener('click', (ev) => {
  const k = ev.target.closest('button');
  if (!k) return;
  const ds = k.dataset;
  if (ds.listeOeffnen) oeffne(ds.listeOeffnen);
  else if (ds.listeAnlegen !== undefined) oeffneListenDialog(null);
  else if (ds.listenZurueck !== undefined) { offeneListe = null; sortieren = false; zeichneAlles(); }
  else if (ds.listenMenue !== undefined) $('listen-menue').showModal();
  else if (ds.sortierenEnde !== undefined) { sortieren = false; zeichneAlles(); }
  else if (ds.eintragDetails) oeffneDetails('eintrag', d.eintraege.find((e) => e.id === ds.eintragDetails));
  else if (ds.einrueckenUmschalten !== undefined) {
    einruecken = !einruecken;
    zeichneAlles();
    el.querySelector('[data-eintrag-neu] input')?.focus();
  } else if (ds.einruecken) {
    // Unterpunkt des Überpunkts darüber werden
    const oben = oberpunkteVon(offeneListe).filter(eintragSichtbar);
    const i = oben.findIndex((e) => e.id === ds.einruecken);
    if (i > 0) aktion(() => verschiebeEintrag(ds.einruecken, oben[i - 1].id));
  } else if (ds.ausruecken) aktion(() => verschiebeEintrag(ds.ausruecken, null));
});

el.addEventListener('change', (ev) => {
  const id = ev.target.dataset.eintragHaken;
  if (id) aktion(() => schalteEintrag(id));
});

// Neuer Punkt (mit ⇥: als Unterpunkt des letzten Überpunkts)
el.addEventListener('submit', async (ev) => {
  if (ev.target.dataset.eintragNeu === undefined) return;
  ev.preventDefault();
  const feld = ev.target.querySelector('input');
  const text = feld.value.trim();
  if (!text) return;
  feld.value = '';
  const oben = oberpunkteVon(offeneListe).filter(eintragSichtbar);
  const eltern = einruecken && oben.length ? oben[oben.length - 1].id : null;
  await aktion(() => neuerEintrag(offeneListe, text, eltern));
  el.querySelector('[data-eintrag-neu] input')?.focus(); // gleich den nächsten eintippen
});

// ---------- Sortieren: am Griff ziehen ----------
// Überpunkte (mit ihren Unterpunkten) lassen sich untereinander verschieben,
// Unterpunkte innerhalb ihres Überpunkts.
el.addEventListener('pointerdown', (ev) => {
  const griff = ev.target.closest('[data-griff]');
  if (!griff) return;
  ev.preventDefault();
  const zeile = griff.closest('[data-ziehbar]');
  const behaelter = zeile.parentElement;
  const geschwister = (richtung) => {
    let x = richtung > 0 ? zeile.nextElementSibling : zeile.previousElementSibling;
    while (x && !x.matches('[data-ziehbar]')) x = richtung > 0 ? x.nextElementSibling : x.previousElementSibling;
    return x;
  };
  let startY = ev.clientY;
  zeile.classList.add('gezogen');
  griff.setPointerCapture(ev.pointerId);

  const bewegen = (e) => {
    let dy = e.clientY - startY;
    const unten = geschwister(1);
    const drueber = geschwister(-1);
    if (unten && dy > unten.offsetHeight / 2) {
      behaelter.insertBefore(unten, zeile);
      startY += unten.offsetHeight;
    } else if (drueber && dy < -drueber.offsetHeight / 2) {
      behaelter.insertBefore(zeile, drueber);
      startY -= drueber.offsetHeight;
    }
    dy = e.clientY - startY;
    zeile.style.transform = `translateY(${dy}px)`;
  };
  const ende = () => {
    griff.removeEventListener('pointermove', bewegen);
    griff.removeEventListener('pointerup', ende);
    griff.removeEventListener('pointercancel', ende);
    zeile.style.transform = '';
    zeile.classList.remove('gezogen');
    const ids = [...behaelter.children].filter((x) => x.matches('[data-ziehbar]')).map((x) => x.dataset.ziehbar);
    aktion(() => ordneNeu(ids));
  };
  griff.addEventListener('pointermove', bewegen);
  griff.addEventListener('pointerup', ende);
  griff.addEventListener('pointercancel', ende);
});

// ---------- Menü „···“ ----------
const menue = $('listen-menue');
menue.addEventListener('click', (ev) => {
  const k = ev.target.closest('button');
  if (!k) return;
  menue.close();
  const liste = d.listen.find((l) => l.id === offeneListe);
  if (!liste) return;
  if (k.dataset.menue === 'sortieren') { sortieren = true; zeichneAlles(); }
  if (k.dataset.menue === 'bearbeiten') oeffneListenDialog(liste);
  if (k.dataset.menue === 'loeschen' && confirm(`Liste „${liste.name}“ mit allen Punkten löschen?`)) {
    offeneListe = null;
    aktion(() => loescheListe(liste.id));
  }
});

// ---------- Fenster: Liste anlegen oder bearbeiten (Name, Emoji, Farbe) ----------
const listenDialog = $('liste-dialog');
const EMOJIS = ['📋', '🗓️', '🛒', '🎁', '✈️', '📚', '🏠', '💡', '🎯', '❤️'];
let bearbeiteteListe = null;

function oeffneListenDialog(liste) {
  bearbeiteteListe = liste;
  $('liste-ueberschrift').textContent = liste ? 'Liste bearbeiten' : 'Neue Liste';
  $('liste-name').value = liste ? liste.name : '';
  $('liste-emoji').value = liste ? liste.emoji : '📋';
  $('liste-emojis').innerHTML = EMOJIS.map((x) =>
    `<button type="button" class="emoji-knopf" data-emoji="${x}">${x}</button>`).join('');
  zeichneListenFarben(liste ? liste.farbe : cssVar('--habit-1'));
  listenDialog.showModal();
}

function zeichneListenFarben(gewaehlt) {
  $('liste-farben').innerHTML = ['--habit-1', '--habit-2', '--habit-3', '--habit-4'].map((v) => {
    const farbe = cssVar(v);
    return `<button type="button" class="farb-kreis" data-farbe="${farbe}" style="background:${farbe}"
      aria-label="Farbe ${farbe}" aria-pressed="${gewaehlt.toLowerCase() === farbe.toLowerCase()}"></button>`;
  }).join('');
}

$('liste-emojis').addEventListener('click', (ev) => {
  const k = ev.target.closest('[data-emoji]');
  if (k) $('liste-emoji').value = k.dataset.emoji;
});
$('liste-farben').addEventListener('click', (ev) => {
  const k = ev.target.closest('[data-farbe]');
  if (k) zeichneListenFarben(k.dataset.farbe);
});
$('liste-abbrechen').addEventListener('click', () => listenDialog.close());

$('liste-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const name = $('liste-name').value.trim();
  if (!name) return;
  listenDialog.close();
  const felder = {
    name,
    emoji: $('liste-emoji').value.trim() || '📋',
    farbe: $('liste-farben').querySelector('[aria-pressed="true"]')?.dataset.farbe || cssVar('--habit-1'),
  };
  if (bearbeiteteListe) {
    aktion(() => aendereListe(bearbeiteteListe.id, felder));
  } else {
    let neu = null;
    await aktion(async () => { neu = await neueListe(felder); });
    if (neu) oeffne(neu.id);
  }
});
