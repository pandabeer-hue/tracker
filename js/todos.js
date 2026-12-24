// Todos: Reiter „Todos“, Kasten „Wichtig“, Tages-Todos auf „Heute“ und eigene Listen
import {
  d, aktion, beiAenderung, todoPlatz, nachFaelligkeit, naechstesVorkommen,
  neuesTodo, aendereTodo, schalteTodo, loescheTodo, speichereSerie, loescheSerie,
  punkteVonTodo, schalteTodoPunkt, speichereTodoPunkte,
  eintraegeVon, offeneEintraege, neueListe, benenneListe, loescheListe,
  neuerEintrag, schalteEintrag, loescheEintrag,
} from './daten.js';
import { heute, plusTage, wochenStart, format, kurzDatum, esc } from './hilfen.js';

const el = document.getElementById('todos-inhalt');

// ---------- Bausteine (auch für „Heute“) ----------

// Eine Todo-Zeile: Kästchen zum Abhaken + Text (antippen = bearbeiten).
// Hat das Todo eine Checkliste, stehen die Unterpunkte darunter (solange es offen ist).
function todoZeile(t, info) {
  const punkte = punkteVonTodo(t.id);
  const fertig = punkte.filter((p) => p.erledigt).length;
  const infoText = [punkte.length ? `☑ ${fertig}/${punkte.length}` : '', info, t.notiz ? '📝' : '']
    .filter(Boolean).join(' · ');
  return `
    <li class="todo-zeile ${t.erledigt_am ? 'erledigt' : ''}">
      <div class="todo-haupt">
        <input type="checkbox" class="haken" data-todo-haken="${t.id}" ${t.erledigt_am ? 'checked' : ''}
          aria-label="Erledigt: ${esc(t.titel)}">
        <button type="button" class="todo-text" data-todo-bearbeiten="${t.id}">
          <span>${esc(t.titel)}</span>
          ${infoText ? `<span class="klein gedaempft">${infoText}</span>` : ''}
        </button>
      </div>
      ${punkte.length && !t.erledigt_am ? `
        <ul class="unterpunkte">${punkte.map((p) => `
          <li class="${p.erledigt ? 'erledigt' : ''}">
            <label class="zeile">
              <input type="checkbox" class="haken" data-todo-punkt-haken="${p.id}" ${p.erledigt ? 'checked' : ''}>
              <span>${esc(p.text)}</span>
            </label>
          </li>`).join('')}
        </ul>` : ''}
    </li>`;
}

// „Heute“, „Morgen“ oder „Do, 10.12.“, dazu Uhrzeit und ↻ bei wiederkehrenden
function wann(t) {
  let text = t.faellig_am === heute() ? 'Heute'
    : t.faellig_am === plusTage(heute(), 1) ? 'Morgen'
      : kurzDatum(t.faellig_am);
  if (t.uhrzeit) text += ' · ' + t.uhrzeit;
  if (t.serie_id) text = '↻ ' + text;
  if (t.erinnerung_uhrzeit && !t.serie_id) text += ' · 🔔';
  return text;
}

// Roter Kasten „Wichtig“: alle überfälligen Todos, älteste oben. Leer → nichts anzeigen.
// (Gerade abgehakte bleiben noch 24 Stunden durchgestrichen stehen.)
export function wichtigKarte() {
  const liste = d.todos.filter((t) => todoPlatz(t) === 'wichtig').sort(nachFaelligkeit);
  if (liste.length === 0) return '';
  return `
    <section class="karte wichtig" aria-label="Wichtig">
      <h2 class="wichtig-titel">Wichtig</h2>
      <ul class="liste">${liste.map((t) =>
        todoZeile(t, `seit ${kurzDatum(t.faellig_am)}${t.uhrzeit ? ' ' + t.uhrzeit : ''}`)).join('')}
      </ul>
    </section>`;
}

// Todos eines Tages für „Heute“ (Überfällige stehen stattdessen unter „Wichtig“).
// Heute erscheinen zusätzlich Todos früherer Tage, die noch durchgestrichen stehen bleiben.
export function tagesTodos(tag) {
  const istHeute = tag === heute();
  const liste = d.todos.filter((t) => todoPlatz(t) === 'liste'
    && (t.faellig_am === tag || (istHeute && t.erledigt_am && t.faellig_am < tag))).sort(nachFaelligkeit);
  return `
    <div class="karte">
      ${liste.length
        ? `<ul class="liste">${liste.map((t) => todoZeile(t, [
          t.serie_id ? '↻' : '', t.faellig_am !== tag ? kurzDatum(t.faellig_am) : '', t.uhrzeit || '',
        ].filter(Boolean).join(' '))).join('')}</ul>`
        : `<p class="gedaempft">${istHeute ? 'Keine Todos für heute.' : 'Keine Todos an diesem Tag.'}</p>`}
      ${istHeute ? `
        <form class="neu-zeile" data-todo-schnell="${tag}">
          <input type="text" placeholder="Neues Todo für heute" aria-label="Neues Todo für heute" required>
          <button type="submit" class="knopf-klein">Hinzufügen</button>
        </form>` : ''}
    </div>`;
}

// ---------- Reiter „Todos“ ----------
function zeichne() {
  const sonntag = plusTage(wochenStart(heute()), 6);
  const liste = d.todos.filter((t) => todoPlatz(t) === 'liste').sort(nachFaelligkeit);
  const dieseWoche = liste.filter((t) => t.faellig_am <= sonntag);
  const spaeter = liste.filter((t) => t.faellig_am > sonntag);

  el.innerHTML = `
    <button type="button" class="knopf-haupt" data-todo-neu>Todo hinzufügen</button>
    ${wichtigKarte()}
    <h2>Diese Woche</h2>
    <div class="karte">${dieseWoche.length
      ? `<ul class="liste">${dieseWoche.map((t) => todoZeile(t, wann(t))).join('')}</ul>`
      : '<p class="gedaempft">Nichts mehr geplant.</p>'}</div>
    <h2>Später</h2>
    <div class="karte">${spaeter.length
      ? `<ul class="liste">${spaeter.map((t) => todoZeile(t, wann(t))).join('')}</ul>`
      : '<p class="gedaempft">Nichts geplant.</p>'}</div>
    <h2>Wiederkehrend</h2>
    <div class="karte">${d.serien.length
      ? `<ul class="liste">${d.serien.map((s) => `
          <li><button type="button" class="zeile-knopf" data-serie-bearbeiten="${s.id}">
            <span class="habit-text">
              <span>${esc(s.titel)}</span>
              <span class="klein gedaempft">${serienText(s)}</span>
            </span>
            <span class="gedaempft klein">Bearbeiten</span>
          </button></li>`).join('')}</ul>`
      : '<p class="gedaempft">Noch keine. Lege ein Todo mit Wiederholung an.</p>'}</div>
    <h2>Listen</h2>
    <div class="karte">
      ${d.listen.length
        ? `<ul class="liste">${d.listen.map((l) => {
          const offen = offeneEintraege(l.id);
          return `
          <li><button type="button" class="zeile-knopf" data-liste-oeffnen="${l.id}">
            <span class="habit-text"><span>${esc(l.name)}</span></span>
            <span class="gedaempft klein">${offen ? `${offen} offen` : ''}</span>
            <span class="gedaempft" aria-hidden="true">›</span>
          </button></li>`;
        }).join('')}</ul>`
        : '<p class="gedaempft">Noch keine Listen, z. B. für Einkäufe oder Geschenkideen.</p>'}
      <form class="neu-zeile" data-liste-neu>
        <input type="text" placeholder="Neue Liste" aria-label="Name der neuen Liste" required>
        <button type="submit" class="knopf-klein">Anlegen</button>
      </form>
    </div>
  `;
}

function serienText(s) {
  let text = s.wiederholung === 'monat' ? `jeden Monat am ${Number(s.start_am.slice(8))}.`
    : s.wiederholung === 'jahr' ? `jedes Jahr am ${format(s.start_am, { day: 'numeric', month: 'numeric' })}`
      : `jeden ${format(s.start_am, { weekday: 'long' })}`;
  if (s.uhrzeit) text += ` · ${s.uhrzeit}`;
  const naechstes = naechstesVorkommen(s);
  if (naechstes) text += ` · nächstes Mal ${kurzDatum(naechstes)}`;
  if (s.erinnerung_uhrzeit) text += ` · 🔔 ${erinnerungText(s)}`;
  return text;
}

// „am Vortag 13:00“ oder „am selben Tag 08:00“
function erinnerungText(e) {
  return `${e.erinnerung_tage_vorher === 1 ? 'am Vortag' : 'am selben Tag'} ${e.erinnerung_uhrzeit}`;
}

// ---------- Bedienung (gilt auf „Heute“ und im Reiter „Todos“) ----------
document.addEventListener('change', (e) => {
  const f = e.target.dataset;
  if (f.todoHaken) aktion(() => schalteTodo(f.todoHaken));
  if (f.todoPunktHaken) aktion(() => schalteTodoPunkt(f.todoPunktHaken));
  if (f.eintragHaken) aktion(() => schalteEintrag(f.eintragHaken));
});

document.addEventListener('click', (e) => {
  const k = e.target.closest('button');
  if (!k) return;
  if (k.dataset.todoBearbeiten) oeffneDialog('todo', d.todos.find((t) => t.id === k.dataset.todoBearbeiten));
  if (k.dataset.serieBearbeiten) oeffneDialog('serie', d.serien.find((s) => s.id === k.dataset.serieBearbeiten));
  if (k.dataset.todoNeu !== undefined) oeffneDialog('neu', null);
  if (k.dataset.listeOeffnen) oeffneListe(k.dataset.listeOeffnen);
  if (k.dataset.eintragLoeschen) aktion(() => loescheEintrag(k.dataset.eintragLoeschen));
});

// Neue Liste anlegen und gleich öffnen
document.addEventListener('submit', async (e) => {
  if (e.target.dataset.listeNeu === undefined) return;
  e.preventDefault();
  const feld = e.target.querySelector('input');
  const name = feld.value.trim();
  if (!name) return;
  feld.value = '';
  let neu = null;
  await aktion(async () => { neu = await neueListe(name); });
  if (neu) oeffneListe(neu.id);
});

// Schnelles Anlegen auf „Heute“
document.addEventListener('submit', async (e) => {
  const tag = e.target.dataset.todoSchnell;
  if (!tag) return;
  e.preventDefault();
  const feld = e.target.querySelector('input');
  const titel = feld.value.trim();
  if (!titel) return;
  feld.value = '';
  await aktion(() => neuesTodo({ titel, faellig_am: tag }));
  document.querySelector('[data-todo-schnell] input')?.focus(); // gleich das nächste eintippen
});

// ---------- Fenster zum Anlegen/Bearbeiten ----------
const $ = (id) => document.getElementById(id);
const dialog = $('todo-dialog');
let modus = 'neu';   // 'neu', 'todo' (einzelnes Todo/Vorkommen) oder 'serie'
let bearbeitet = null;
let entwurf = [];    // Checkliste im Fenster: [{ id (fehlt bei neuen), text }]

function oeffneDialog(neuerModus, eintrag) {
  modus = neuerModus;
  bearbeitet = eintrag;
  $('todo-ueberschrift').textContent =
    modus === 'neu' ? 'Neues Todo' : modus === 'serie' ? 'Wiederkehrendes Todo' : 'Todo bearbeiten';
  $('todo-titel').value = eintrag ? eintrag.titel : '';
  $('todo-datum').value = eintrag ? (modus === 'serie' ? eintrag.start_am : eintrag.faellig_am) : heute();
  $('todo-uhrzeit').value = eintrag?.uhrzeit || '';
  $('todo-wiederholung').value = '';
  $('todo-wiederholung-feld').hidden = modus !== 'neu';
  // Erinnerung: bei einzelnen Vorkommen einer Serie gilt die Erinnerung der Serie
  $('todo-erinnerung-feld').hidden = modus === 'todo' && Boolean(eintrag.serie_id);
  $('todo-erinnerung').value = eintrag?.erinnerung_uhrzeit ? String(eintrag.erinnerung_tage_vorher) : '';
  $('todo-erinnerung-zeit').value = eintrag?.erinnerung_uhrzeit || '13:00';
  // Checkliste: wird erst beim Speichern übernommen
  entwurf = modus === 'todo' ? punkteVonTodo(eintrag.id).map((p) => ({ id: p.id, text: p.text })) : [];
  $('todo-punkt-neu').value = '';
  zeichneEntwurf();
  $('todo-notiz').value = modus === 'todo' ? eintrag.notiz || '' : '';
  $('todo-loeschen').hidden = modus === 'neu';
  $('todo-loeschen').textContent = modus === 'serie' ? 'Wiederkehrendes Todo löschen' : 'Todo löschen';
  aktualisiereTexte();
  dialog.showModal();
}

// Beschriftung und Hinweis passend zum Modus
function aktualisiereTexte() {
  $('todo-erinnerung-zeit').disabled = !$('todo-erinnerung').value;
  const wiederkehrend = modus === 'serie' || $('todo-wiederholung').value;
  $('todo-datum-label').textContent = wiederkehrend ? 'Erstes Mal am' : 'Datum';
  // Checkliste und Notiz nur bei einzelnen Todos
  $('todo-punkte-feld').hidden = Boolean(wiederkehrend);
  $('todo-notiz-feld').hidden = Boolean(wiederkehrend);
  let hinweis = '';
  if (wiederkehrend) hinweis = 'Wiederholt sich jede Woche am gleichen Wochentag. Ist die Uhrzeit vorbei, landet es unter „Wichtig“.';
  if (modus === 'serie') hinweis += ' Änderungen gelten ab heute; erledigte und verpasste bleiben, wie sie sind.';
  if (modus === 'todo' && bearbeitet.serie_id) hinweis = 'Gehört zu einem wiederkehrenden Todo. Änderungen gelten nur für dieses eine Mal. Die Erinnerung stellst du beim wiederkehrenden Todo ein (Reiter Todos → Wiederkehrend).';
  $('todo-hinweis').textContent = hinweis;
  $('todo-hinweis').hidden = !hinweis;
}
$('todo-wiederholung').addEventListener('change', () => {
  // Startwert für wiederkehrende Todos (Uni-Aufgaben): am Vortag um 13:00
  if ($('todo-wiederholung').value && !$('todo-erinnerung').value) {
    $('todo-erinnerung').value = '1';
    $('todo-erinnerung-zeit').value = '13:00';
  }
  aktualisiereTexte();
});
$('todo-erinnerung').addEventListener('change', aktualisiereTexte);

// ---------- Checkliste im Fenster ----------
function zeichneEntwurf() {
  $('todo-punkte').innerHTML = entwurf.map((p, i) => `
    <li class="punkt-zeile">
      <input type="text" value="${esc(p.text)}" data-entwurf="${i}" aria-label="Unterpunkt">
      <button type="button" class="mini rot" data-entwurf-loeschen="${i}" aria-label="${esc(p.text)} löschen">✕</button>
    </li>`).join('');
}

function entwurfHinzufuegen() {
  const text = $('todo-punkt-neu').value.trim();
  if (!text) return;
  entwurf.push({ text });
  $('todo-punkt-neu').value = '';
  zeichneEntwurf();
  $('todo-punkt-neu').focus(); // gleich den nächsten eintippen
}
$('todo-punkt-hinzu').addEventListener('click', entwurfHinzufuegen);
// Eingabetaste im Feld „Neuer Unterpunkt“ fügt hinzu, statt das ganze Fenster zu speichern
$('todo-punkt-neu').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    entwurfHinzufuegen();
  }
});
$('todo-punkte').addEventListener('input', (e) => {
  const i = e.target.dataset.entwurf;
  if (i !== undefined) entwurf[Number(i)].text = e.target.value;
});
$('todo-punkte').addEventListener('click', (e) => {
  const k = e.target.closest('[data-entwurf-loeschen]');
  if (!k) return;
  entwurf.splice(Number(k.dataset.entwurfLoeschen), 1);
  zeichneEntwurf();
});

$('todo-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const titel = $('todo-titel').value.trim();
  const datum = $('todo-datum').value;
  const uhrzeit = $('todo-uhrzeit').value || null;
  if (!titel || !datum) return;
  dialog.close();

  // Checkliste: auch einen eingetippten, aber noch nicht hinzugefügten Punkt mitnehmen
  const rest = $('todo-punkt-neu').value.trim();
  if (rest) entwurf.push({ text: rest });
  const punkte = entwurf.map((p) => ({ ...p, text: p.text.trim() })).filter((p) => p.text);
  const notiz = $('todo-notiz').value.trim() || null;

  // Erinnerung: keine, am selben Tag oder am Vortag um eine Uhrzeit
  const auswahl = $('todo-erinnerung').value;
  const erinnerung = auswahl
    ? { erinnerung_tage_vorher: Number(auswahl), erinnerung_uhrzeit: $('todo-erinnerung-zeit').value || '13:00' }
    : { erinnerung_tage_vorher: 0, erinnerung_uhrzeit: null };

  if (modus === 'serie') {
    aktion(() => speichereSerie(bearbeitet.id, { titel, start_am: datum, uhrzeit, ...erinnerung, erinnert_fuer: null }));
  } else if (modus === 'todo' && bearbeitet.serie_id) {
    aktion(() => Promise.all([
      aendereTodo(bearbeitet.id, { titel, faellig_am: datum, uhrzeit, notiz }),
      speichereTodoPunkte(bearbeitet.id, punkte),
    ]));
  } else if (modus === 'todo') {
    // erinnert_am zurücksetzen, damit eine geänderte Erinnerung wieder verschickt wird
    aktion(() => Promise.all([
      aendereTodo(bearbeitet.id, { titel, faellig_am: datum, uhrzeit, notiz, ...erinnerung, erinnert_am: null }),
      speichereTodoPunkte(bearbeitet.id, punkte),
    ]));
  } else if ($('todo-wiederholung').value) {
    aktion(() => speichereSerie(null, { titel, start_am: datum, uhrzeit, wiederholung: $('todo-wiederholung').value, ...erinnerung }));
  } else {
    aktion(async () => {
      const neu = await neuesTodo({ titel, faellig_am: datum, uhrzeit, notiz, ...erinnerung });
      if (punkte.length) await speichereTodoPunkte(neu.id, punkte);
    });
  }
});

$('todo-abbrechen').addEventListener('click', () => dialog.close());

$('todo-loeschen').addEventListener('click', () => {
  if (modus === 'serie') {
    if (!confirm(`„${bearbeitet.titel}“ löschen? Alle Vorkommen werden gelöscht, auch verpasste unter „Wichtig“.`)) return;
    dialog.close();
    aktion(() => loescheSerie(bearbeitet.id));
  } else {
    if (!confirm(`„${bearbeitet.titel}“ löschen?`)) return;
    dialog.close();
    aktion(() => loescheTodo(bearbeitet.id));
  }
});

// ---------- Fenster: eigene Liste ----------
const listeDialog = $('liste-dialog');
let offeneListe = null; // id der gerade geöffneten Liste

function oeffneListe(id) {
  offeneListe = id;
  $('liste-neu').value = '';
  zeichneListe();
  listeDialog.showModal();
}

function zeichneListe() {
  if (!offeneListe) return;
  const liste = d.listen.find((l) => l.id === offeneListe);
  if (!liste) { // z. B. auf dem anderen Gerät gelöscht
    if (listeDialog.open) listeDialog.close();
    return;
  }
  $('liste-titel').textContent = liste.name;
  const eintraege = eintraegeVon(liste.id);
  $('liste-inhalt').innerHTML = eintraege.length
    ? `<ul class="liste">${eintraege.map((e) => `
        <li class="eintrag-zeile ${e.erledigt_am ? 'erledigt' : ''}">
          <label class="zeile">
            <input type="checkbox" class="haken" data-eintrag-haken="${e.id}" ${e.erledigt_am ? 'checked' : ''}>
            <span>${esc(e.text)}</span>
          </label>
          <button type="button" class="mini rot" data-eintrag-loeschen="${e.id}" aria-label="${esc(e.text)} löschen">✕</button>
        </li>`).join('')}</ul>`
    : '<p class="gedaempft">Noch leer. Tippe oben einen Eintrag ein.</p>';
}

listeDialog.addEventListener('close', () => { offeneListe = null; });
$('liste-fertig').addEventListener('click', () => listeDialog.close());

$('liste-neu-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = $('liste-neu').value.trim();
  const id = offeneListe;
  if (!text || !id) return;
  $('liste-neu').value = '';
  await aktion(() => neuerEintrag(id, text));
  if (listeDialog.open) $('liste-neu').focus(); // gleich den nächsten eintippen
});

$('liste-umbenennen').addEventListener('click', () => {
  const liste = d.listen.find((l) => l.id === offeneListe);
  const name = prompt('Neuer Name der Liste', liste.name)?.trim();
  if (name) aktion(() => benenneListe(liste.id, name));
});

$('liste-loeschen').addEventListener('click', () => {
  const liste = d.listen.find((l) => l.id === offeneListe);
  if (!confirm(`Liste „${liste.name}“ mit allen Einträgen löschen?`)) return;
  listeDialog.close();
  aktion(() => loescheListe(liste.id));
});

beiAenderung(zeichne);
beiAenderung(zeichneListe);
