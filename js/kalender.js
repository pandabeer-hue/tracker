// Kalender: Monatsansicht mit farbigen Punkten und Detailraster pro Routine/Habit
import {
  d, beiAenderung, routineAnteil, habitErledigt, habitArt, punkteVon,
  punktErledigt, serie, wochenAnzahl, nutzungsStart,
} from './daten.js';
import { heute, plusTage, wochenStart, tageZwischen, format, esc } from './hilfen.js';
import { abgestufteFarbe } from './farben.js';
import { punkteFuerTag, waehleTag } from './heute.js';
import { zeigeReiter } from './reiter.js';

const el = document.getElementById('kalender-inhalt');

let monat = heute().slice(0, 8) + '01'; // erster Tag des angezeigten Monats
let detail = null;                       // { typ: 'routine' | 'habit', id } oder null
let zeitraum = '4w';
let gewaehlteZelle = null;               // angetippter Tag im Raster

// Zeiträume für das Detailraster (Anzahl Wochen-Spalten)
const ZEITRAEUME = [
  { key: '4w', name: '4 Wochen', wochen: 4 },
  { key: '3m', name: '3 Monate', wochen: 13 },
  { key: '6m', name: '6 Monate', wochen: 26 },
  { key: '1j', name: '1 Jahr', wochen: 53 },
];

// Längere Zeiträume erst, wenn die App länger genutzt wird als der vorherige Zeitraum
function erlaubteZeitraeume() {
  const genutzteTage = tageZwischen(nutzungsStart(), heute()) + 1;
  return ZEITRAEUME.filter((z, i) => i === 0 || genutzteTage > ZEITRAEUME[i - 1].wochen * 7);
}

// ---------- Hilfen ----------
function monatPlus(m, n) {
  const dt = new Date(m + 'T12:00:00Z');
  dt.setUTCMonth(dt.getUTCMonth() + n);
  return dt.toISOString().slice(0, 10);
}

function eintragVon(det) {
  return det.typ === 'routine'
    ? d.routinen.find((r) => r.id === det.id)
    : d.habits.find((h) => h.id === det.id);
}

// Farbe eines Tages im Raster (oder null, wenn nichts erledigt)
function zellenFarbe(det, eintrag, tag) {
  if (det.typ === 'habit') return habitErledigt(eintrag, tag) ? eintrag.farbe : null;
  const anteil = routineAnteil(eintrag, tag);
  return anteil > 0 ? abgestufteFarbe(eintrag.farbe, anteil) : null;
}

// ---------- Anzeige ----------
let nachRechts = true; // Raster beim nächsten Zeichnen ganz nach rechts (zu heute) scrollen

function zeichne() {
  if (detail && !eintragVon(detail)) detail = null; // z. B. gelöscht
  const altePosition = el.querySelector('.raster-scroll')?.scrollLeft || 0;
  el.innerHTML = detail ? detailAnsicht() : monatsAnsicht();
  const scroll = el.querySelector('.raster-scroll');
  if (scroll) scroll.scrollLeft = nachRechts ? scroll.scrollWidth : altePosition;
  nachRechts = false;
}

// ----- Monatsansicht -----
function monatsAnsicht() {
  const ersterMonat = nutzungsStart().slice(0, 8) + '01';
  const diesMonat = heute().slice(0, 8) + '01';
  const tageImMonat = tageZwischen(monat, monatPlus(monat, 1));
  const leer = tageZwischen(wochenStart(monat), monat); // Lücke vor dem 1. (Montag = 0)

  let zellen = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
    .map((t) => `<span class="monat-kopf" aria-hidden="true">${t}</span>`).join('');
  zellen += '<span></span>'.repeat(leer);
  for (let i = 0; i < tageImMonat; i++) {
    const tag = plusTage(monat, i);
    const zukunft = tag > heute();
    zellen += `
      <button type="button" class="monat-tag ${tag === heute() ? 'ist-heute' : ''}" data-tag="${tag}"
        ${zukunft ? 'disabled' : ''} aria-label="${format(tag, { weekday: 'long', day: 'numeric', month: 'long' })}">
        <span class="tag-zahl">${i + 1}</span>
        <span class="punkte">${zukunft ? '' : punkteFuerTag(tag)}</span>
      </button>`;
  }

  return `
    <div class="karte tage-karte">
      <div class="tage-kopf">
        <button type="button" class="pfeil" data-aktion="monat-zurueck" aria-label="Vorheriger Monat"
          ${monat <= ersterMonat ? 'disabled' : ''}>‹</button>
        <strong>${format(monat, { month: 'long', year: 'numeric' })}</strong>
        <button type="button" class="pfeil" data-aktion="monat-vor" aria-label="Nächster Monat"
          ${monat >= diesMonat ? 'disabled' : ''}>›</button>
      </div>
      <div class="monat">${zellen}</div>
    </div>
    <p class="klein gedaempft">Tippe auf einen Tag, um ihn auf „Heute“ zu öffnen und nachzutragen.</p>
    <h2>Details</h2>
    <div class="karte"><ul class="liste">
      ${d.routinen.map((r) => detailZeile('routine', r, monatsInfoRoutine(r, tageImMonat))).join('')}
      ${d.habits.map((h) => detailZeile('habit', h, monatsInfoHabit(h, tageImMonat))).join('')}
    </ul></div>`;
}

function detailZeile(typ, eintrag, info) {
  return `
    <li><button type="button" class="zeile-knopf" data-detail-typ="${typ}" data-detail-id="${eintrag.id}">
      <span class="punkt gross" style="background:${eintrag.farbe}"></span>
      <span class="habit-text">
        <span>${esc(eintrag.name)}</span>
        <span class="klein gedaempft">${info}</span>
      </span>
      <span class="gedaempft" aria-hidden="true">›</span>
    </button></li>`;
}

function monatsInfoRoutine(r, tageImMonat) {
  let ganz = 0, teil = 0;
  for (let i = 0; i < tageImMonat; i++) {
    const a = routineAnteil(r, plusTage(monat, i));
    if (a === 1) ganz++; else if (a > 0) teil++;
  }
  return `${ganz} ${ganz === 1 ? 'Tag' : 'Tage'} ganz, ${teil} teilweise in diesem Monat`;
}

function monatsInfoHabit(h, tageImMonat) {
  let n = 0;
  for (let i = 0; i < tageImMonat; i++) if (habitErledigt(h, plusTage(monat, i))) n++;
  return `${n} ${n === 1 ? 'Tag' : 'Tage'} in diesem Monat`;
}

// ----- Detailansicht mit Raster -----
function detailAnsicht() {
  const eintrag = eintragVon(detail);
  const erlaubt = erlaubteZeitraeume();
  if (!erlaubt.some((z) => z.key === zeitraum)) zeitraum = erlaubt[0].key;
  const z = ZEITRAEUME.find((x) => x.key === zeitraum);

  const start = plusTage(wochenStart(heute()), -(z.wochen - 1) * 7); // Montag der ersten Spalte

  return `
    <button type="button" class="knopf-klein zurueck" data-aktion="zurueck">‹ Kalender</button>
    <h2 class="karten-titel">
      <span class="punkt gross" style="background:${eintrag.farbe}"></span>
      <span>${esc(eintrag.name)}</span>
    </h2>
    ${erlaubt.length > 1 ? `
      <div class="segmente" role="group" aria-label="Zeitraum">
        ${erlaubt.map((x) => `
          <button type="button" data-zeitraum="${x.key}" aria-pressed="${x.key === zeitraum}">${x.name}</button>`).join('')}
      </div>` : `<p class="klein gedaempft">Längere Zeiträume erscheinen, sobald du die App länger nutzt.</p>`}
    <div class="karte">
      ${raster(eintrag, start, z.wochen)}
      <p class="klein zellen-info" aria-live="polite">${zellenInfo(eintrag)}</p>
    </div>
    <div class="karte"><ul class="liste">
      ${statistik(eintrag, start).map(([name, wert]) =>
        `<li class="stat-zeile"><span>${name}</span><strong>${wert}</strong></li>`).join('')}
    </ul></div>`;
}

// Raster wie bei GitHub: Spalten = Wochen, Zeilen = Montag bis Sonntag
function raster(eintrag, start, wochen) {
  // Kästchengröße passend zur Bildschirmbreite (bei langen Zeiträumen seitlich scrollen)
  const breite = Math.min(window.innerWidth, 720) - 4 * 16 - 28;
  const zelle = Math.max(14, Math.min(40, Math.floor((breite - (wochen - 1) * 3) / wochen)));
  const wochenziel = detail.typ === 'habit' && eintrag.ziel_pro_woche;

  let html = '';
  ['Mo', '', 'Mi', '', 'Fr', '', 'So'].forEach((t, i) => {
    html += `<span class="raster-wochentag" style="grid-column:1;grid-row:${i + 2}">${t}</span>`;
  });

  for (let w = 0; w < wochen; w++) {
    const montag = plusTage(start, w * 7);
    // Monatsname über der Woche, in der ein Monat beginnt
    for (let t = 0; t < 7; t++) {
      const tag = plusTage(montag, t);
      if (tag.endsWith('-01') || (w === 0 && t === 0)) {
        html += `<span class="raster-monat" style="grid-column:${w + 2};grid-row:1">${format(tag, { month: 'short' }).replace('.', '')}</span>`;
        break;
      }
    }
    for (let t = 0; t < 7; t++) {
      const tag = plusTage(montag, t);
      if (tag > heute()) continue;
      const farbe = zellenFarbe(detail, eintrag, tag);
      html += `<button type="button" class="zelle ${tag === gewaehlteZelle ? 'gewaehlt' : ''}" data-zelle="${tag}"
        style="grid-column:${w + 2};grid-row:${t + 2};${farbe ? 'background:' + farbe : ''}"
        aria-label="${format(tag, { weekday: 'short', day: 'numeric', month: 'short' })}: ${farbe ? 'erledigt' : 'nicht erledigt'}"></button>`;
    }
    // Häkchen unter Wochen, in denen das Wochenziel erreicht wurde
    if (wochenziel && wochenAnzahl(eintrag, montag) >= eintrag.ziel_pro_woche) {
      html += `<span class="raster-ziel" style="grid-column:${w + 2};grid-row:9;color:${eintrag.farbe}" title="Ziel erreicht">✓</span>`;
    }
  }
  return `<div class="raster-scroll"><div class="raster" style="--zelle:${zelle}px">${html}</div></div>`;
}

// Text unter dem Raster für das angetippte Kästchen
function zellenInfo(eintrag) {
  if (!gewaehlteZelle) return '<span class="gedaempft">Tippe auf ein Kästchen für Details.</span>';
  const tag = gewaehlteZelle;
  let text;
  if (detail.typ === 'habit') {
    text = habitErledigt(eintrag, tag) ? 'erledigt' + (habitArt(eintrag, tag) ? ' · ' + esc(habitArt(eintrag, tag)) : '') : 'nicht erledigt';
  } else {
    const punkte = punkteVon(eintrag.id);
    const n = punkte.filter((p) => punktErledigt(p.id, tag)).length;
    text = `${n} von ${punkte.length} erledigt`;
  }
  return `<strong>${format(tag, { weekday: 'short', day: 'numeric', month: 'short' })}</strong>: ${text}`;
}

// Kennzahlen unter dem Raster
function statistik(eintrag, start) {
  const von = start > nutzungsStart() ? start : nutzungsStart();
  const tage = [];
  for (let t = von; t <= heute(); t = plusTage(t, 1)) tage.push(t);
  const zeilen = [];

  if (detail.typ === 'routine') {
    const anteile = tage.map((t) => routineAnteil(eintrag, t));
    zeilen.push(['Ganz erledigt', anteile.filter((a) => a === 1).length + ' Tage']);
    zeilen.push(['Teilweise erledigt', anteile.filter((a) => a > 0 && a < 1).length + ' Tage']);
    const schnitt = anteile.length ? anteile.reduce((s, a) => s + a, 0) / anteile.length : 0;
    zeilen.push(['Durchschnitt', Math.round(schnitt * 100) + ' %']);
    return zeilen;
  }

  const h = eintrag;
  zeilen.push(['Erledigt im Zeitraum', tage.filter((t) => habitErledigt(h, t)).length + ' Tage']);
  if (h.ziel_pro_woche) {
    // Wochen ab Nutzungsbeginn bis zur aktuellen Woche
    let wochen = 0, erreicht = 0;
    for (let m = wochenStart(von); m <= heute(); m = plusTage(m, 7)) {
      wochen++;
      if (wochenAnzahl(h, m) >= h.ziel_pro_woche) erreicht++;
    }
    zeilen.push(['Wochenziel erreicht', `${erreicht} von ${wochen} Wochen`]);
  } else {
    zeilen.push(['Aktuelle Serie', serie(h) + ' Tage']);
    zeilen.push(['Längste Serie', laengsteSerie(h) + ' Tage']);
  }
  // Arten (z. B. Gym / Laufen/Radfahren) im Zeitraum zählen
  if (h.arten.length) {
    const zaehler = {};
    for (const t of tage) {
      if (!habitErledigt(h, t)) continue;
      const art = habitArt(h, t) || 'ohne Angabe';
      zaehler[art] = (zaehler[art] || 0) + 1;
    }
    for (const [art, n] of Object.entries(zaehler)) zeilen.push([esc(art), n + ' Tage']);
  }
  return zeilen;
}

function laengsteSerie(h) {
  const tage = [...d.habitHaken.keys()]
    .filter((s) => s.startsWith(h.id + '|'))
    .map((s) => s.split('|')[1])
    .sort();
  let laengste = 0, aktuell = 0, vorher = null;
  for (const t of tage) {
    aktuell = vorher && plusTage(vorher, 1) === t ? aktuell + 1 : 1;
    if (aktuell > laengste) laengste = aktuell;
    vorher = t;
  }
  return laengste;
}

// ---------- Bedienung ----------
el.addEventListener('click', (e) => {
  const k = e.target.closest('button');
  if (!k) return;
  const a = k.dataset.aktion;

  if (a === 'monat-zurueck') monat = monatPlus(monat, -1);
  else if (a === 'monat-vor') monat = monatPlus(monat, 1);
  else if (a === 'zurueck') detail = null;
  else if (k.dataset.detailId) {
    detail = { typ: k.dataset.detailTyp, id: k.dataset.detailId };
    gewaehlteZelle = null;
    nachRechts = true;
    window.scrollTo(0, 0);
  } else if (k.dataset.zeitraum) {
    zeitraum = k.dataset.zeitraum;
    nachRechts = true;
  }
  else if (k.dataset.zelle) gewaehlteZelle = k.dataset.zelle;
  else if (k.dataset.tag) {
    // Tag auf „Heute“ öffnen, um nachzutragen
    waehleTag(k.dataset.tag);
    zeigeReiter('heute');
    return;
  }
  zeichne();
});

beiAenderung(zeichne);
