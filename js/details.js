// Fenster „Details“ für einen Listen-Punkt oder einen Checklisten-Punkt in einem Todo:
// Titel, Notiz, optionales Datum (mit Uhrzeit), bei Listen auch „Gehört zu“ und Farbe.
import {
  aktion, oberpunkteVon, kinderVon, aendereEintrag, verschiebeEintrag, loescheEintrag,
  aendereTodoPunkt,
} from './daten.js';
import { heute, jetztUhrzeit, kurzDatum, esc, cssVar } from './hilfen.js';

const $ = (id) => document.getElementById(id);
const dialog = $('details-dialog');
let art = 'eintrag';  // 'eintrag' (Listen-Punkt) oder 'todoPunkt' (Checkliste im Todo)
let punkt = null;
let hatKinder = false; // Überpunkt mit Unterpunkten: kann nicht selbst Unterpunkt werden

// Kleine Hinweise unter dem Text: Datum (rot, wenn vorbei) und 📝 bei einer Notiz
export function infoHinweise(p) {
  const teile = [];
  if (p.datum) {
    const vorbei = !p.erledigt_am && !p.erledigt && (p.datum < heute()
      || (p.datum === heute() && p.uhrzeit && p.uhrzeit <= jetztUhrzeit()));
    teile.push(`<span class="chip ${vorbei ? 'rot' : ''}">${kurzDatum(p.datum)}${p.uhrzeit ? ' ' + p.uhrzeit : ''}</span>`);
  }
  if (p.notiz) teile.push('<span aria-label="hat eine Notiz">📝</span>');
  return teile.length ? `<span class="punkt-info">${teile.join('')}</span>` : '';
}

const FARBEN = ['--habit-1', '--habit-2', '--habit-3', '--habit-4'];

export function oeffneDetails(neueArt, eintrag) {
  art = neueArt;
  punkt = eintrag;
  $('details-text').value = eintrag.text;
  $('details-notiz').value = eintrag.notiz || '';
  $('details-datum-an').checked = Boolean(eintrag.datum);
  $('details-datum').value = eintrag.datum || heute();
  $('details-uhrzeit').value = eintrag.uhrzeit || '';

  // „Gehört zu“: nur bei Listen-Punkten ohne eigene Unterpunkte
  const istListe = art === 'eintrag';
  hatKinder = istListe && kinderVon(eintrag.id).length > 0;
  $('details-eltern-feld').hidden = !istListe || hatKinder;
  if (istListe && !hatKinder) {
    const moeglich = oberpunkteVon(eintrag.liste_id).filter((e) => e.id !== eintrag.id);
    $('details-eltern').innerHTML = '<option value="">– keinem (ist selbst Überpunkt) –</option>'
      + moeglich.map((e) => `<option value="${e.id}">${esc(e.text)}</option>`).join('');
    $('details-eltern').value = eintrag.eltern_id || '';
  }

  // Farbe: nur bei Überpunkten. Löschen: nur bei Listen-Punkten (Checklisten-Punkte im Todo-Fenster)
  zeichneFarben(eintrag.farbe || '');
  $('details-loeschen').hidden = !istListe;
  aktualisiere();
  dialog.showModal();
}

function zeichneFarben(gewaehlt) {
  $('details-farben').innerHTML = `
    <button type="button" class="farb-kreis keine" data-farbe="" aria-label="Keine Farbe" aria-pressed="${!gewaehlt}"></button>
    ${FARBEN.map((v) => {
      const farbe = cssVar(v);
      return `<button type="button" class="farb-kreis" data-farbe="${farbe}" style="background:${farbe}"
        aria-label="Farbe ${farbe}" aria-pressed="${gewaehlt.toLowerCase() === farbe.toLowerCase()}"></button>`;
    }).join('')}`;
}

// Felder ein- und ausblenden, je nach Auswahl
function aktualisiere() {
  $('details-datum-felder').hidden = !$('details-datum-an').checked;
  const wirdUeberpunkt = art === 'eintrag' && (hatKinder || !$('details-eltern').value);
  $('details-farbe-feld').hidden = !wirdUeberpunkt;
}
$('details-datum-an').addEventListener('change', aktualisiere);
$('details-eltern').addEventListener('change', aktualisiere);
$('details-farben').addEventListener('click', (e) => {
  const k = e.target.closest('[data-farbe]');
  if (k) zeichneFarben(k.dataset.farbe);
});

$('details-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const text = $('details-text').value.trim();
  if (!text) return;
  dialog.close();
  const datumAn = $('details-datum-an').checked && $('details-datum').value;
  const felder = {
    text,
    notiz: $('details-notiz').value.trim() || null,
    datum: datumAn ? $('details-datum').value : null,
    uhrzeit: datumAn ? $('details-uhrzeit').value || null : null,
  };
  if (art === 'todoPunkt') {
    aktion(() => aendereTodoPunkt(punkt.id, felder));
    return;
  }
  if (!$('details-farbe-feld').hidden) {
    felder.farbe = $('details-farben').querySelector('[aria-pressed="true"]')?.dataset.farbe || null;
  }
  const eltern = $('details-eltern-feld').hidden ? punkt.eltern_id : $('details-eltern').value || null;
  const id = punkt.id;
  aktion(async () => {
    await aendereEintrag(id, felder);
    await verschiebeEintrag(id, eltern);
  });
});

$('details-abbrechen').addEventListener('click', () => dialog.close());

$('details-loeschen').addEventListener('click', () => {
  const kinder = kinderVon(punkt.id).length;
  if (!confirm(kinder ? `„${punkt.text}“ und seine ${kinder} Unterpunkte löschen?` : `„${punkt.text}“ löschen?`)) return;
  dialog.close();
  aktion(() => loescheEintrag(punkt.id));
});
