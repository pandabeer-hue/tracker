// Einstellungen: Routinen (Name, Farbe, Unterpunkte) und Habits verwalten
import {
  d, aktion, beiAenderung, punkteVon, aendereRoutine, neuerPunkt, aenderePunkt,
  loeschePunkt, verschiebePunkt, speichereHabit, loescheHabit,
} from './daten.js';
import { esc, cssVar } from './hilfen.js';

const el = document.getElementById('verwalten');
let fokusNachZeichnen = null; // Eingabefeld, das nach dem Neuzeichnen wieder aktiv sein soll

// ---------- Anzeige ----------
function zeichne() {
  el.innerHTML = `
    <h2>Routinen</h2>
    ${d.routinen.map(routineKarte).join('')}
    <h2>Habits</h2>
    <div class="karte">
      ${d.habits.length ? `<ul class="liste">${d.habits.map((h) => `
        <li><button type="button" class="zeile-knopf" data-habit-bearbeiten="${h.id}">
          <span class="punkt gross" style="background:${h.farbe}"></span>
          <span class="habit-text">
            <span>${esc(h.name)}</span>
            <span class="klein gedaempft">${zielText(h)}${h.arten.length ? ' · ' + esc(h.arten.join(', ')) : ''}</span>
          </span>
          <span class="gedaempft klein">Bearbeiten</span>
        </button></li>`).join('')}</ul>` : '<p class="gedaempft">Noch keine Habits.</p>'}
      <button type="button" class="knopf-haupt abstand-oben" data-habit-neu>Habit hinzufügen</button>
    </div>
  `;
  if (fokusNachZeichnen) {
    el.querySelector(fokusNachZeichnen)?.focus();
    fokusNachZeichnen = null;
  }
}

function routineKarte(r) {
  const punkte = punkteVon(r.id);
  return `
    <section class="karte">
      <div class="kopf-zeile">
        <input type="color" class="farbwahl" value="${r.farbe}" data-routine-farbe="${r.id}" aria-label="Farbe von ${esc(r.name)}">
        <input type="text" class="name-feld" value="${esc(r.name)}" data-routine-name="${r.id}" aria-label="Name der Routine">
      </div>
      <ul class="liste">${punkte.map((p, i) => `
        <li class="punkt-zeile">
          <input type="text" value="${esc(p.name)}" data-punkt-name="${p.id}" aria-label="Unterpunkt">
          <button type="button" class="mini" data-hoch="${p.id}" aria-label="${esc(p.name)} nach oben" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="mini" data-runter="${p.id}" aria-label="${esc(p.name)} nach unten" ${i === punkte.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" class="mini rot" data-punkt-loeschen="${p.id}" aria-label="${esc(p.name)} löschen">✕</button>
        </li>`).join('')}
      </ul>
      <div class="erinnerung-zeile">
        <label class="zeile">
          <input type="checkbox" class="haken" data-erinnerung-an="${r.id}" ${r.erinnerung_uhrzeit ? 'checked' : ''}>
          Tägliche Erinnerung um
        </label>
        <input type="time" class="zeit-feld" data-erinnerung-zeit="${r.id}" value="${r.erinnerung_uhrzeit || '07:50'}"
          ${r.erinnerung_uhrzeit ? '' : 'disabled'} aria-label="Uhrzeit der Erinnerung für ${esc(r.name)}">
      </div>
      <form class="neu-zeile" data-neu-form="${r.id}">
        <input type="text" data-neu="${r.id}" placeholder="Neuer Unterpunkt" aria-label="Neuer Unterpunkt für ${esc(r.name)}" required>
        <button type="submit" class="knopf-klein">Hinzufügen</button>
      </form>
    </section>`;
}

function zielText(h) {
  return h.ziel_pro_woche ? `${h.ziel_pro_woche}-mal pro Woche` : 'täglich';
}

// ---------- Bedienung: Routinen ----------
el.addEventListener('change', (e) => {
  const f = e.target;
  const wert = f.value.trim();
  if (f.dataset.routineFarbe) aktion(() => aendereRoutine(f.dataset.routineFarbe, { farbe: f.value }));
  if (f.dataset.routineName && wert) aktion(() => aendereRoutine(f.dataset.routineName, { name: wert }));
  if (f.dataset.punktName && wert) aktion(() => aenderePunkt(f.dataset.punktName, { name: wert }));
  // Erinnerung ein/aus oder Uhrzeit geändert (letzte_erinnerung zurücksetzen, damit die neue Zeit heute noch gilt)
  if (f.dataset.erinnerungAn || f.dataset.erinnerungZeit) {
    const id = f.dataset.erinnerungAn || f.dataset.erinnerungZeit;
    const an = el.querySelector(`[data-erinnerung-an="${id}"]`).checked;
    const zeit = el.querySelector(`[data-erinnerung-zeit="${id}"]`).value || '07:50';
    aktion(() => aendereRoutine(id, { erinnerung_uhrzeit: an ? zeit : null, letzte_erinnerung: null }));
  }
});

el.addEventListener('submit', (e) => {
  e.preventDefault();
  const routineId = e.target.dataset.neuForm;
  const feld = e.target.querySelector('input');
  const name = feld.value.trim();
  if (!name) return;
  feld.value = '';
  fokusNachZeichnen = `[data-neu="${routineId}"]`; // gleich den nächsten Unterpunkt eintippen
  aktion(() => neuerPunkt(routineId, name));
});

el.addEventListener('click', (e) => {
  const k = e.target.closest('button');
  if (!k) return;
  if (k.dataset.hoch) aktion(() => verschiebePunkt(k.dataset.hoch, -1));
  if (k.dataset.runter) aktion(() => verschiebePunkt(k.dataset.runter, +1));
  if (k.dataset.punktLoeschen) {
    const p = d.punkte.find((x) => x.id === k.dataset.punktLoeschen);
    if (confirm(`„${p.name}“ löschen? Die bisherigen Haken dafür gehen verloren.`)) {
      aktion(() => loeschePunkt(p.id));
    }
  }
  if (k.dataset.habitBearbeiten) oeffneHabitDialog(d.habits.find((h) => h.id === k.dataset.habitBearbeiten));
  if (k.dataset.habitNeu !== undefined) oeffneHabitDialog(null);
});

// ---------- Fenster zum Anlegen/Bearbeiten eines Habits ----------
const dialog = document.getElementById('habit-dialog');
const form = document.getElementById('habit-form');
const $ = (id) => document.getElementById(id);
let bearbeiteterHabit = null;

// Farbvorschläge aus den CSS-Variablen
const VORSCHLAEGE = ['--habit-1', '--habit-2', '--habit-3', '--habit-4'];
$('farb-vorschlaege').innerHTML = VORSCHLAEGE.map((v, i) =>
  `<button type="button" class="farb-knopf" style="background:var(${v})" data-var="${v}" aria-label="Farbvorschlag ${i + 1}"></button>`).join('');
$('farb-vorschlaege').addEventListener('click', (e) => {
  const k = e.target.closest('[data-var]');
  if (k) { $('habit-farbe').value = cssVar(k.dataset.var); markiereFarbe(); }
});
$('habit-farbe').addEventListener('input', markiereFarbe);

// zeigt, welcher Farbvorschlag gerade gewählt ist
function markiereFarbe() {
  const farbe = $('habit-farbe').value.toLowerCase();
  document.querySelectorAll('.farb-knopf').forEach((k) =>
    k.setAttribute('aria-pressed', cssVar(k.dataset.var).toLowerCase() === farbe));
}

// Tippen ins Zahlenfeld wählt automatisch „x-mal pro Woche“
$('habit-anzahl').addEventListener('focus', () => { form.ziel.value = 'woche'; });

function oeffneHabitDialog(habit) {
  bearbeiteterHabit = habit;
  $('habit-titel').textContent = habit ? 'Habit bearbeiten' : 'Neuer Habit';
  $('habit-name').value = habit ? habit.name : '';
  $('habit-farbe').value = habit ? habit.farbe : cssVar('--habit-1');
  form.ziel.value = habit && habit.ziel_pro_woche ? 'woche' : 'taeglich';
  $('habit-anzahl').value = habit && habit.ziel_pro_woche ? habit.ziel_pro_woche : 3;
  $('habit-arten').value = habit ? habit.arten.join(', ') : '';
  $('habit-loeschen').hidden = !habit;
  markiereFarbe();
  dialog.showModal();
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const woche = form.ziel.value === 'woche';
  const anzahl = Math.min(7, Math.max(1, parseInt($('habit-anzahl').value, 10) || 1));
  const felder = {
    name: $('habit-name').value.trim(),
    farbe: $('habit-farbe').value,
    ziel_pro_woche: woche ? anzahl : null,
    arten: $('habit-arten').value.split(',').map((a) => a.trim()).filter(Boolean),
  };
  if (!felder.name) return;
  dialog.close();
  const id = bearbeiteterHabit?.id;
  aktion(() => speichereHabit(id, felder));
});

$('habit-abbrechen').addEventListener('click', () => dialog.close());

$('habit-loeschen').addEventListener('click', () => {
  const h = bearbeiteterHabit;
  if (confirm(`„${h.name}“ wirklich löschen? Alle bisherigen Haken dafür gehen verloren.`)) {
    dialog.close();
    aktion(() => loescheHabit(h.id));
  }
});

beiAenderung(zeichne);
