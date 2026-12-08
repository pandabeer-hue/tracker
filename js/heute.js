// Bildschirm „Heute“: Wichtig, 7-Tage-Leiste, Routinen, Habits und Todos des Tages
import {
  d, aktion, beiAenderung, punkteVon, punktErledigt, routineAnteil,
  habitErledigt, habitArt, serie, wochenAnzahl, schaltePunkt, setzeHabit,
} from './daten.js';
import { heute, plusTage, wochenStart, format, esc } from './hilfen.js';
import { abgestufteFarbe } from './farben.js';
import { wichtigKarte, tagesTodos } from './todos.js';

const el = document.getElementById('heute-inhalt');

let letzterHeute = heute();
let fensterEnde = letzterHeute; // letzter Tag der 7-Tage-Leiste
let gewaehlt = letzterHeute;    // Tag, der unten angezeigt und abgehakt wird

// Nach Mitternacht (oder beim Wieder-Öffnen am nächsten Tag) zurück auf heute
export function pruefeNeuenTag() {
  if (heute() !== letzterHeute) {
    letzterHeute = fensterEnde = gewaehlt = heute();
  }
}

// Einen bestimmten Tag auf „Heute“ auswählen (z. B. aus dem Kalender)
export function waehleTag(tag) {
  gewaehlt = tag;
  fensterEnde = plusTage(tag, 3) < heute() ? plusTage(tag, 3) : heute();
  zeichne();
}

// ---------- Anzeige ----------
function zeichne() {
  const istHeute = gewaehlt === heute();
  el.innerHTML = `
    <p class="gedaempft">${format(heute(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    ${wichtigKarte()}
    ${tageLeiste()}
    ${istHeute ? '' : `
      <div class="hinweis-nachtragen">
        <span>Du trägst für <strong>${format(gewaehlt, { weekday: 'short', day: 'numeric', month: 'numeric' })}</strong> nach.</span>
        <button type="button" class="knopf-klein" data-aktion="heute">Zu heute</button>
      </div>`}
    <h2>Routinen</h2>
    ${d.routinen.map(routineKarte).join('')}
    <h2>Habits</h2>
    ${habitListe()}
    <h2>Todos</h2>
    ${tagesTodos(gewaehlt)}
  `;
}

function tageLeiste() {
  const start = plusTage(fensterEnde, -6);
  let tage = '';
  for (let i = 0; i < 7; i++) {
    const tag = plusTage(start, i);
    tage += `
      <button type="button" class="tag ${tag === heute() ? 'ist-heute' : ''}" data-tag="${tag}"
        aria-pressed="${tag === gewaehlt}"
        aria-label="${format(tag, { weekday: 'long', day: 'numeric', month: 'long' })}">
        <span class="tag-name">${format(tag, { weekday: 'short' }).replace('.', '')}</span>
        <span class="tag-zahl">${format(tag, { day: 'numeric' })}</span>
        <span class="punkte">${punkteFuerTag(tag)}</span>
      </button>`;
  }
  const zeitraum = `${format(start, { day: 'numeric', month: 'short' })} – ${format(fensterEnde, { day: 'numeric', month: 'short' })}`;
  return `
    <div class="karte tage-karte">
      <div class="tage-kopf">
        <button type="button" class="pfeil" data-aktion="frueher" aria-label="Eine Woche zurück">‹</button>
        <span class="gedaempft">${zeitraum}</span>
        <button type="button" class="pfeil" data-aktion="spaeter" aria-label="Eine Woche vor"
          ${fensterEnde >= heute() ? 'disabled' : ''}>›</button>
      </div>
      <div class="tage">${tage}</div>
    </div>`;
}

// Ein farbiger Punkt pro (teilweise) erledigter Routine und pro erledigtem Habit
export function punkteFuerTag(tag) {
  let html = '';
  for (const r of d.routinen) {
    const anteil = routineAnteil(r, tag);
    if (anteil > 0) html += `<span class="punkt" style="background:${abgestufteFarbe(r.farbe, anteil)}"></span>`;
  }
  for (const h of d.habits) {
    if (habitErledigt(h, tag)) html += `<span class="punkt" style="background:${h.farbe}"></span>`;
  }
  return html;
}

function routineKarte(r) {
  const punkte = punkteVon(r.id);
  const erledigt = punkte.filter((p) => punktErledigt(p.id, gewaehlt)).length;
  const anteil = routineAnteil(r, gewaehlt);
  return `
    <section class="karte" style="--farbe:${r.farbe}">
      <h3 class="karten-titel">
        <span class="punkt gross" style="background:${anteil > 0 ? abgestufteFarbe(r.farbe, anteil) : 'var(--farbe-rand)'}"></span>
        <span>${esc(r.name)}</span>
        <span class="zaehler gedaempft">${erledigt}/${punkte.length}</span>
      </h3>
      ${punkte.length === 0
        ? '<p class="gedaempft">Noch keine Unterpunkte. Lege sie unter Einstellungen an.</p>'
        : `<ul class="liste">${punkte.map((p) => `
            <li><label class="zeile">
              <input type="checkbox" class="haken" data-punkt="${p.id}" ${punktErledigt(p.id, gewaehlt) ? 'checked' : ''}>
              <span>${esc(p.name)}</span>
            </label></li>`).join('')}</ul>`}
    </section>`;
}

function habitListe() {
  if (d.habits.length === 0) {
    return '<div class="karte"><p class="gedaempft">Noch keine Habits. Lege sie unter Einstellungen an.</p></div>';
  }
  return `<div class="karte"><ul class="liste">${d.habits.map((h) => {
    const erledigt = habitErledigt(h, gewaehlt);
    return `
      <li><button type="button" class="habit-knopf" data-habit="${h.id}" aria-pressed="${erledigt}" style="--farbe:${h.farbe}">
        <span class="kreis" aria-hidden="true">✓</span>
        <span class="habit-text">
          <span>${esc(h.name)}</span>
          <span class="klein gedaempft">${habitInfo(h, erledigt)}</span>
        </span>
      </button></li>`;
  }).join('')}</ul></div>`;
}

// Zeile unter dem Habit-Namen: Serie oder Wochenstand, dazu die gewählte Art
function habitInfo(h, erledigt) {
  let info;
  if (h.ziel_pro_woche) {
    const anzahl = wochenAnzahl(h, gewaehlt);
    const woche = wochenStart(gewaehlt) === wochenStart(heute())
      ? 'diese Woche'
      : `Woche ab ${format(wochenStart(gewaehlt), { day: 'numeric', month: 'numeric' })}`;
    info = `${anzahl} von ${h.ziel_pro_woche} · ${woche}`;
    if (anzahl >= h.ziel_pro_woche) info += ' · geschafft ✓';
  } else {
    const n = serie(h);
    info = n > 0 ? `Serie: ${n} ${n === 1 ? 'Tag' : 'Tage'}` : 'täglich';
  }
  const art = habitArt(h, gewaehlt);
  if (erledigt && art) info += ' · ' + esc(art);
  return info;
}

// ---------- Bedienung ----------
el.addEventListener('click', async (e) => {
  const knopf = e.target.closest('button');
  if (!knopf) return;

  if (knopf.dataset.tag) {
    gewaehlt = knopf.dataset.tag;
  } else if (knopf.dataset.aktion === 'frueher') {
    fensterEnde = plusTage(fensterEnde, -7);
    gewaehlt = fensterEnde;
  } else if (knopf.dataset.aktion === 'spaeter') {
    fensterEnde = plusTage(fensterEnde, 7);
    if (fensterEnde > heute()) fensterEnde = heute();
    gewaehlt = fensterEnde;
  } else if (knopf.dataset.aktion === 'heute') {
    fensterEnde = gewaehlt = heute();
  } else if (knopf.dataset.habit) {
    await habitGetippt(knopf.dataset.habit);
    return;
  }
  zeichne();
});

el.addEventListener('change', (e) => {
  const punktId = e.target.dataset.punkt;
  if (punktId) aktion(() => schaltePunkt(punktId, gewaehlt));
});

async function habitGetippt(habitId) {
  const h = d.habits.find((x) => x.id === habitId);
  const tag = gewaehlt;
  if (habitErledigt(h, tag)) {
    aktion(() => setzeHabit(h.id, tag, null)); // Haken wieder entfernen
  } else if (h.arten.length > 0) {
    const art = await frageArt(h);              // z. B. Gym oder Laufen/Radfahren
    if (art !== null) aktion(() => setzeHabit(h.id, tag, art));
  } else {
    aktion(() => setzeHabit(h.id, tag, ''));
  }
}

// Fenster mit der Auswahl der Art; liefert die Art oder null (Abbrechen)
function frageArt(h) {
  const dialog = document.getElementById('art-dialog');
  document.getElementById('art-titel').textContent = `${h.name}: Was hast du gemacht?`;
  const auswahl = document.getElementById('art-auswahl');
  auswahl.innerHTML = h.arten.map((a) =>
    `<button type="button" class="knopf-haupt" style="background:${h.farbe}" data-art="${esc(a)}">${esc(a)}</button>`).join('');
  return new Promise((fertig) => {
    dialog.onclick = (e) => {
      const knopf = e.target.closest('button');
      if (e.target === dialog || knopf) {   // Tippen daneben = Abbrechen
        dialog.close();
        fertig(knopf && knopf.dataset.art !== undefined ? knopf.dataset.art : null);
      }
    };
    dialog.oncancel = () => fertig(null);
    dialog.showModal();
  });
}

beiAenderung(zeichne);
