// Lädt und speichert Routinen, Habits und Todos in Supabase.
// Alle Daten liegen zusätzlich im Speicher (Objekt "d"), damit die App schnell reagiert.
import { supabase } from './supabase.js';
import { heute, plusTage, plusMonate, wochenStart, jetztUhrzeit, cssVar } from './hilfen.js';

export const d = {
  routinen: [],
  punkte: [],
  habits: [],
  routineHaken: new Set(), // Einträge "punktId|tag"
  habitHaken: new Map(),   // "habitId|tag" → gewählte Art (oder '')
  todos: [],
  serien: [],              // wiederkehrende Todos
  todoPunkte: [],          // Checklisten-Punkte in Todos
  listen: [],              // eigene Listen (z. B. Einkaufen)
  eintraege: [],           // Einträge der eigenen Listen
};

// ---------- Neu zeichnen nach Änderungen ----------
const zeichner = [];
export function beiAenderung(fn) { zeichner.push(fn); }
export function zeichneAlles() { zeichner.forEach((fn) => fn()); }

// Führt eine Änderung aus: sofort anzeigen, dann speichern.
// Klappt das Speichern nicht, wird alles neu geladen und eine Meldung gezeigt.
export async function aktion(fn) {
  const laufend = fn();
  zeichneAlles();
  try {
    await laufend;
  } catch (fehler) {
    console.error(fehler);
    alert('Das hat leider nicht geklappt. Bitte Internetverbindung prüfen und nochmal versuchen.');
    await ladeAlles().catch(() => {});
  }
  zeichneAlles();
}

// Wirft einen Fehler, wenn Supabase einen meldet
function pruefe({ data, error }) {
  if (error) throw error;
  return data;
}

// Lädt alle Zeilen einer Tabelle (Supabase liefert höchstens 1000 auf einmal)
async function alleZeilen(tabelle) {
  const alle = [];
  for (let von = 0; ; von += 1000) {
    const teil = pruefe(await supabase.from(tabelle).select('*').order('id').range(von, von + 999));
    alle.push(...teil);
    if (teil.length < 1000) return alle;
  }
}

const nachReihenfolge = (a, b) => a.reihenfolge - b.reihenfolge || a.erstellt_am.localeCompare(b.erstellt_am);

// ---------- Laden ----------
export async function ladeAlles() {
  const [routinen, punkte, habits, rHaken, hHaken, todos, serien, todoPunkte, listen, eintraege] = await Promise.all([
    alleZeilen('routinen'), alleZeilen('routine_punkte'), alleZeilen('habits'),
    alleZeilen('routine_haken'), alleZeilen('habit_haken'),
    alleZeilen('todos'), alleZeilen('todo_serien'),
    alleZeilen('todo_punkte'), alleZeilen('listen'), alleZeilen('listen_eintraege'),
  ]);

  // Beim allerersten Start: Morgen- und Abendroutine sowie Sport anlegen
  if (routinen.length === 0 && habits.length === 0) {
    await legeStartwerteAn();
    return ladeAlles();
  }

  d.routinen = routinen.map(kurzeUhrzeit).sort(nachReihenfolge);
  d.punkte = punkte.sort(nachReihenfolge);
  d.habits = habits.sort(nachReihenfolge);
  d.routineHaken = new Set(rHaken.map((h) => h.punkt_id + '|' + h.tag));
  d.habitHaken = new Map(hHaken.map((h) => [h.habit_id + '|' + h.tag, h.art || '']));
  d.todos = todos.map(kurzeUhrzeit);
  d.serien = serien.map(kurzeUhrzeit);
  d.todoPunkte = todoPunkte.map(kurzeUhrzeit).sort(nachReihenfolge);
  d.listen = listen.sort((a, b) => a.erstellt_am.localeCompare(b.erstellt_am));
  d.eintraege = eintraege.map(kurzeUhrzeit);
  await raeumeListenAuf();
  await erzeugeVorkommen(); // fehlende Vorkommen wiederkehrender Todos anlegen
}

async function legeStartwerteAn() {
  pruefe(await supabase.from('routinen').insert([
    { name: 'Morgenroutine', farbe: cssVar('--habit-1'), reihenfolge: 0, erinnerung_uhrzeit: '07:50' },
    { name: 'Abendroutine', farbe: cssVar('--habit-2'), reihenfolge: 1 },
  ]));
  pruefe(await supabase.from('habits').insert({
    name: 'Sport', farbe: cssVar('--habit-3'), ziel_pro_woche: 3, arten: ['Gym', 'Laufen/Radfahren'],
  }));
}

// ---------- Berechnungen ----------
export const punkteVon = (routineId) => d.punkte.filter((p) => p.routine_id === routineId);
export const punktErledigt = (punktId, tag) => d.routineHaken.has(punktId + '|' + tag);
export const habitErledigt = (habit, tag) => d.habitHaken.has(habit.id + '|' + tag);
export const habitArt = (habit, tag) => d.habitHaken.get(habit.id + '|' + tag) || '';

// Anteil erledigter Unterpunkte einer Routine an einem Tag (0 bis 1)
export function routineAnteil(routine, tag) {
  const punkte = punkteVon(routine.id);
  if (punkte.length === 0) return 0;
  return punkte.filter((p) => punktErledigt(p.id, tag)).length / punkte.length;
}

// Serie: Tage in Folge bis heute (zählt ab gestern, wenn heute noch offen ist)
export function serie(habit) {
  let tag = heute();
  if (!habitErledigt(habit, tag)) tag = plusTage(tag, -1);
  let anzahl = 0;
  while (habitErledigt(habit, tag)) {
    anzahl++;
    tag = plusTage(tag, -1);
  }
  return anzahl;
}

// Wie oft der Habit in der Woche des Tages erledigt wurde
export function wochenAnzahl(habit, tag) {
  const start = wochenStart(tag);
  let anzahl = 0;
  for (let i = 0; i < 7; i++) if (habitErledigt(habit, plusTage(start, i))) anzahl++;
  return anzahl;
}

// Erster Tag, an dem die App genutzt wurde (frühestes Anlegen oder frühester Haken)
export function nutzungsStart() {
  let start = heute();
  for (const x of [...d.routinen, ...d.habits]) {
    const tag = heute(new Date(x.erstellt_am));
    if (tag < start) start = tag;
  }
  for (const s of [...d.routineHaken, ...d.habitHaken.keys()]) {
    const tag = s.split('|')[1];
    if (tag < start) start = tag;
  }
  return start;
}

// ---------- Abhaken ----------
export async function schaltePunkt(punktId, tag) {
  const schluessel = punktId + '|' + tag;
  if (d.routineHaken.has(schluessel)) {
    d.routineHaken.delete(schluessel);
    pruefe(await supabase.from('routine_haken').delete().eq('punkt_id', punktId).eq('tag', tag));
  } else {
    d.routineHaken.add(schluessel);
    pruefe(await supabase.from('routine_haken')
      .upsert({ punkt_id: punktId, tag }, { onConflict: 'punkt_id,tag', ignoreDuplicates: true }));
  }
}

// art = null → Haken entfernen, sonst abhaken (art darf '' sein)
export async function setzeHabit(habitId, tag, art) {
  const schluessel = habitId + '|' + tag;
  if (art === null) {
    d.habitHaken.delete(schluessel);
    pruefe(await supabase.from('habit_haken').delete().eq('habit_id', habitId).eq('tag', tag));
  } else {
    d.habitHaken.set(schluessel, art);
    pruefe(await supabase.from('habit_haken')
      .upsert({ habit_id: habitId, tag, art: art || null }, { onConflict: 'habit_id,tag' }));
  }
}

// ---------- Routinen und Unterpunkte bearbeiten ----------
export async function aendereRoutine(id, felder) {
  Object.assign(d.routinen.find((r) => r.id === id), felder);
  pruefe(await supabase.from('routinen').update(felder).eq('id', id));
}

export async function neuerPunkt(routineId, name) {
  const punkte = punkteVon(routineId);
  const reihenfolge = punkte.length ? punkte[punkte.length - 1].reihenfolge + 1 : 0;
  const neu = pruefe(await supabase.from('routine_punkte')
    .insert({ routine_id: routineId, name, reihenfolge }).select().single());
  d.punkte.push(neu);
}

export async function aenderePunkt(id, felder) {
  Object.assign(d.punkte.find((p) => p.id === id), felder);
  pruefe(await supabase.from('routine_punkte').update(felder).eq('id', id));
}

export async function loeschePunkt(id) {
  d.punkte = d.punkte.filter((p) => p.id !== id);
  for (const s of d.routineHaken) if (s.startsWith(id + '|')) d.routineHaken.delete(s);
  pruefe(await supabase.from('routine_punkte').delete().eq('id', id));
}

// Unterpunkt eine Stelle nach oben (-1) oder unten (+1) schieben
export async function verschiebePunkt(id, richtung) {
  const punkt = d.punkte.find((p) => p.id === id);
  const liste = punkteVon(punkt.routine_id);
  const i = liste.indexOf(punkt);
  const j = i + richtung;
  if (j < 0 || j >= liste.length) return;
  [liste[i], liste[j]] = [liste[j], liste[i]];
  // Reihenfolge neu durchnummerieren und nur Geänderte speichern
  const geaendert = [];
  liste.forEach((p, nr) => { if (p.reihenfolge !== nr) { p.reihenfolge = nr; geaendert.push(p); } });
  d.punkte.sort(nachReihenfolge);
  await Promise.all(geaendert.map(async (p) =>
    pruefe(await supabase.from('routine_punkte').update({ reihenfolge: p.reihenfolge }).eq('id', p.id))));
}

// ---------- Habits bearbeiten ----------
export async function speichereHabit(id, felder) {
  if (id) {
    Object.assign(d.habits.find((h) => h.id === id), felder);
    pruefe(await supabase.from('habits').update(felder).eq('id', id));
  } else {
    const reihenfolge = d.habits.length ? d.habits[d.habits.length - 1].reihenfolge + 1 : 0;
    const neu = pruefe(await supabase.from('habits').insert({ ...felder, reihenfolge }).select().single());
    d.habits.push(neu);
  }
}

export async function loescheHabit(id) {
  d.habits = d.habits.filter((h) => h.id !== id);
  for (const s of d.habitHaken.keys()) if (s.startsWith(id + '|')) d.habitHaken.delete(s);
  pruefe(await supabase.from('habits').delete().eq('id', id));
}

// =========================================================
// Todos
// =========================================================

// Datenbank liefert Uhrzeiten als '10:00:00' → auf '10:00' kürzen
const kurz = (zeit) => (zeit ? zeit.slice(0, 5) : null);
function kurzeUhrzeit(zeile) {
  const neu = { ...zeile };
  if ('uhrzeit' in neu) neu.uhrzeit = kurz(neu.uhrzeit);
  if ('erinnerung_uhrzeit' in neu) neu.erinnerung_uhrzeit = kurz(neu.erinnerung_uhrzeit);
  return neu;
}

// War das Todo zu diesem Zeitpunkt schon fällig vorbei? (Tag vorbei – oder am Tag, aber Uhrzeit vorbei)
function vorbeiZu(todo, zeitpunkt) {
  const tag = heute(zeitpunkt);
  if (todo.faellig_am < tag) return true;
  return todo.faellig_am === tag && Boolean(todo.uhrzeit) && todo.uhrzeit <= jetztUhrzeit(zeitpunkt);
}

// Überfällig: nicht erledigt und Fälligkeit vorbei
export function istUeberfaellig(todo) {
  return !todo.erledigt_am && vorbeiZu(todo, new Date());
}

// Wie lange abgehakte einmalige Todos noch durchgestrichen stehen bleiben
export const ERLEDIGT_SICHTBAR_STUNDEN = 24;

// Wo ein Todo angezeigt wird: 'wichtig', 'liste' oder null (gar nicht mehr).
// - Wiederkehrende verschwinden sofort nach dem Abhaken.
// - Einmalige bleiben nach dem Abhaken 24 Stunden durchgestrichen stehen:
//   unter „Wichtig“, wenn sie beim Abhaken schon überfällig waren UND dort noch etwas offen ist,
//   sonst in der normalen Liste. (Ist unter „Wichtig“ alles erledigt, verschwindet der Kasten.)
export function todoPlatz(todo) {
  if (!todo.erledigt_am) return istUeberfaellig(todo) ? 'wichtig' : 'liste';
  if (todo.serie_id) return null;
  const erledigt = new Date(todo.erledigt_am);
  if (Date.now() - erledigt.getTime() >= ERLEDIGT_SICHTBAR_STUNDEN * 3600 * 1000) return null;
  return vorbeiZu(todo, erledigt) && d.todos.some(istUeberfaellig) ? 'wichtig' : 'liste';
}

// Sortierung nach Datum, dann Uhrzeit (ohne Uhrzeit zuletzt am Tag)
export const nachFaelligkeit = (a, b) =>
  a.faellig_am.localeCompare(b.faellig_am) || (a.uhrzeit || '99').localeCompare(b.uhrzeit || '99');

// ---------- Wiederkehrende Todos: Vorkommen berechnen ----------
// n-tes Vorkommen einer Serie (0 = erstes)
function nTesVorkommen(serie, n) {
  if (serie.wiederholung === 'monat') return plusMonate(serie.start_am, n);
  if (serie.wiederholung === 'jahr') return plusMonate(serie.start_am, 12 * n);
  return plusTage(serie.start_am, 7 * n); // wöchentlich
}

// Alle Vorkommen zwischen von und bis (jeweils einschließlich)
function vorkommenZwischen(serie, von, bis) {
  const liste = [];
  for (let n = 0; n < 5000; n++) {
    const tag = nTesVorkommen(serie, n);
    if (tag > bis) break;
    if (tag >= von) liste.push(tag);
  }
  return liste;
}

// Nächstes Vorkommen, das noch nicht verpasst ist (heute zählt, solange die Uhrzeit nicht vorbei ist)
export function naechstesVorkommen(serie) {
  for (let n = 0; n < 5000; n++) {
    const tag = nTesVorkommen(serie, n);
    if (tag > heute()) return tag;
    if (tag === heute() && (!serie.uhrzeit || serie.uhrzeit > jetztUhrzeit())) return tag;
  }
  return null;
}

// Legt alle fehlenden Vorkommen bis einschließlich zum nächsten anstehenden an.
// Verpasste Vorkommen bleiben als eigene Aufgaben stehen (→ „Wichtig“).
export async function erzeugeVorkommen() {
  const neu = [];
  const geaendert = [];
  for (const s of d.serien) {
    const ab = s.erzeugt_bis ? plusTage(s.erzeugt_bis, 1) : s.start_am;
    const bis = naechstesVorkommen(s);
    if (!bis || ab > bis) continue;
    for (const tag of vorkommenZwischen(s, ab, bis)) {
      neu.push({ serie_id: s.id, titel: s.titel, faellig_am: tag, uhrzeit: s.uhrzeit });
    }
    s.erzeugt_bis = bis;
    geaendert.push(s);
  }
  if (neu.length) {
    // ignoreDuplicates: falls iPhone und iPad gleichzeitig anlegen, gibt es trotzdem jedes nur einmal
    const zeilen = pruefe(await supabase.from('todos')
      .upsert(neu, { onConflict: 'serie_id,faellig_am', ignoreDuplicates: true }).select());
    d.todos.push(...zeilen.map(kurzeUhrzeit));
  }
  await Promise.all(geaendert.map(async (s) =>
    pruefe(await supabase.from('todo_serien').update({ erzeugt_bis: s.erzeugt_bis }).eq('id', s.id))));
}

// ---------- Todos ändern ----------
export async function neuesTodo(felder) {
  const neu = kurzeUhrzeit(pruefe(await supabase.from('todos').insert(felder).select().single()));
  d.todos.push(neu);
  return neu;
}

export async function aendereTodo(id, felder) {
  Object.assign(d.todos.find((t) => t.id === id), felder);
  pruefe(await supabase.from('todos').update(felder).eq('id', id));
}

export async function schalteTodo(id) {
  const todo = d.todos.find((t) => t.id === id);
  await aendereTodo(id, { erledigt_am: todo.erledigt_am ? null : new Date().toISOString() });
}

export async function loescheTodo(id) {
  d.todos = d.todos.filter((t) => t.id !== id);
  d.todoPunkte = d.todoPunkte.filter((p) => p.todo_id !== id); // Datenbank löscht sie automatisch mit
  pruefe(await supabase.from('todos').delete().eq('id', id));
}

// Serie anlegen oder ändern. Beim Ändern werden offene Vorkommen ab heute neu angelegt,
// damit neuer Titel, Tag oder Uhrzeit gelten. Erledigte und verpasste bleiben, wie sie sind.
export async function speichereSerie(id, felder) {
  if (id) {
    const s = d.serien.find((x) => x.id === id);
    Object.assign(s, felder, { erzeugt_bis: plusTage(heute(), -1) });
    pruefe(await supabase.from('todo_serien').update({ ...felder, erzeugt_bis: s.erzeugt_bis }).eq('id', id));
    const weg = d.todos.filter((t) => t.serie_id === id && !t.erledigt_am && t.faellig_am >= heute() && !istUeberfaellig(t));
    d.todos = d.todos.filter((t) => !weg.includes(t));
    if (weg.length) pruefe(await supabase.from('todos').delete().in('id', weg.map((t) => t.id)));
  } else {
    const neu = pruefe(await supabase.from('todo_serien')
      .insert({ ...felder, erzeugt_bis: plusTage(felder.start_am, -1) }).select().single());
    d.serien.push(kurzeUhrzeit(neu));
  }
  await erzeugeVorkommen();
}

// Serie löschen – mit allen ihren Vorkommen (auch den verpassten)
export async function loescheSerie(id) {
  d.serien = d.serien.filter((s) => s.id !== id);
  d.todos = d.todos.filter((t) => t.serie_id !== id);
  pruefe(await supabase.from('todo_serien').delete().eq('id', id));
}

// ---------- Checkliste in einem Todo ----------
export const punkteVonTodo = (todoId) => d.todoPunkte.filter((p) => p.todo_id === todoId);

// Titel, Notiz oder Datum eines Checklisten-Punkts ändern (Fenster „Details“)
export async function aendereTodoPunkt(id, felder) {
  Object.assign(d.todoPunkte.find((p) => p.id === id), felder);
  pruefe(await supabase.from('todo_punkte').update(felder).eq('id', id));
}

export async function schalteTodoPunkt(id) {
  const punkt = d.todoPunkte.find((p) => p.id === id);
  punkt.erledigt = !punkt.erledigt;
  pruefe(await supabase.from('todo_punkte').update({ erledigt: punkt.erledigt }).eq('id', id));
}

// Speichert die Checkliste aus dem Bearbeiten-Fenster.
// entwurf: [{ id (fehlt bei neuen), text }] in der gewünschten Reihenfolge
export async function speichereTodoPunkte(todoId, entwurf) {
  const alt = punkteVonTodo(todoId);
  const weg = alt.filter((p) => !entwurf.some((n) => n.id === p.id));
  d.todoPunkte = d.todoPunkte.filter((p) => !weg.includes(p));
  const geaendert = [];
  const neue = [];
  entwurf.forEach((n, nr) => {
    const p = alt.find((x) => x.id === n.id);
    if (!p) neue.push({ todo_id: todoId, text: n.text, reihenfolge: nr });
    else if (p.text !== n.text || p.reihenfolge !== nr) {
      Object.assign(p, { text: n.text, reihenfolge: nr });
      geaendert.push(p);
    }
  });
  d.todoPunkte.sort(nachReihenfolge);
  if (weg.length) pruefe(await supabase.from('todo_punkte').delete().in('id', weg.map((p) => p.id)));
  await Promise.all(geaendert.map(async (p) => pruefe(await supabase.from('todo_punkte')
    .update({ text: p.text, reihenfolge: p.reihenfolge }).eq('id', p.id))));
  if (neue.length) {
    d.todoPunkte.push(...pruefe(await supabase.from('todo_punkte').insert(neue).select()));
    d.todoPunkte.sort(nachReihenfolge);
  }
}

// =========================================================
// Eigene Listen (z. B. Einkaufen, Diese Woche)
// Jeder Punkt ist entweder ein Überpunkt (eltern_id leer) oder
// ein Unterpunkt eines Überpunkts. Es gibt nur diese eine Ebene.
// =========================================================

// Überpunkte einer Liste und Unterpunkte eines Überpunkts, jeweils sortiert
export const oberpunkteVon = (listeId) =>
  d.eintraege.filter((e) => e.liste_id === listeId && !e.eltern_id).sort(nachReihenfolge);
export const kinderVon = (elternId) =>
  d.eintraege.filter((e) => e.eltern_id === elternId).sort(nachReihenfolge);

// Abgehakt vor mehr als 24 Stunden?
const langeErledigt = (e) => Boolean(e.erledigt_am)
  && Date.now() - new Date(e.erledigt_am).getTime() >= ERLEDIGT_SICHTBAR_STUNDEN * 3600 * 1000;

// Sichtbar: offen, vor weniger als 24 Stunden abgehakt oder mit noch sichtbaren Unterpunkten
export function eintragSichtbar(e) {
  return !langeErledigt(e) || kinderVon(e.id).some(eintragSichtbar);
}

// Beim Laden: Punkte, die nicht mehr sichtbar sind, endgültig löschen
async function raeumeListenAuf() {
  const weg = d.eintraege.filter((e) => !eintragSichtbar(e));
  if (!weg.length) return;
  d.eintraege = d.eintraege.filter((e) => !weg.includes(e));
  await supabase.from('listen_eintraege').delete().in('id', weg.map((e) => e.id));
}

export const offeneEintraege = (listeId) =>
  d.eintraege.filter((e) => e.liste_id === listeId && !e.erledigt_am);

// ---------- Listen ----------
export async function neueListe(felder) {
  const neu = pruefe(await supabase.from('listen').insert(felder).select().single());
  d.listen.push(neu);
  return neu;
}

export async function aendereListe(id, felder) {
  Object.assign(d.listen.find((l) => l.id === id), felder);
  pruefe(await supabase.from('listen').update(felder).eq('id', id));
}

export async function loescheListe(id) {
  d.listen = d.listen.filter((l) => l.id !== id);
  d.eintraege = d.eintraege.filter((e) => e.liste_id !== id);
  pruefe(await supabase.from('listen').delete().eq('id', id));
}

// ---------- Punkte ----------
// Neuer Punkt am Ende der Liste (elternId leer) oder am Ende der Unterpunkte
export async function neuerEintrag(listeId, text, elternId = null) {
  const geschwister = elternId ? kinderVon(elternId) : oberpunkteVon(listeId);
  const reihenfolge = geschwister.length ? geschwister[geschwister.length - 1].reihenfolge + 1 : 0;
  const neu = pruefe(await supabase.from('listen_eintraege')
    .insert({ liste_id: listeId, text, eltern_id: elternId, reihenfolge }).select().single());
  d.eintraege.push(kurzeUhrzeit(neu));
}

export async function aendereEintrag(id, felder) {
  Object.assign(d.eintraege.find((e) => e.id === id), felder);
  pruefe(await supabase.from('listen_eintraege').update(felder).eq('id', id));
}

// Abhaken oder Haken entfernen. Ein abgehakter Überpunkt hakt auch seine offenen Unterpunkte ab.
export async function schalteEintrag(id) {
  const e = d.eintraege.find((x) => x.id === id);
  const zeit = e.erledigt_am ? null : new Date().toISOString();
  const betroffen = [e, ...(zeit ? kinderVon(id).filter((k) => !k.erledigt_am) : [])];
  betroffen.forEach((x) => { x.erledigt_am = zeit; });
  pruefe(await supabase.from('listen_eintraege').update({ erledigt_am: zeit }).in('id', betroffen.map((x) => x.id)));
}

// Löscht den Punkt samt Unterpunkten (die Datenbank löscht Unterpunkte automatisch mit)
export async function loescheEintrag(id) {
  d.eintraege = d.eintraege.filter((e) => e.id !== id && e.eltern_id !== id);
  pruefe(await supabase.from('listen_eintraege').delete().eq('id', id));
}

// Reihenfolge nach der Liste der ids neu durchnummerieren und nur Geänderte speichern
export async function ordneNeu(ids) {
  const geaendert = [];
  ids.forEach((id, nr) => {
    const e = d.eintraege.find((x) => x.id === id);
    if (e && e.reihenfolge !== nr) { e.reihenfolge = nr; geaendert.push(e); }
  });
  await Promise.all(geaendert.map(async (e) =>
    pruefe(await supabase.from('listen_eintraege').update({ reihenfolge: e.reihenfolge }).eq('id', e.id))));
}

// Unterpunkt eines anderen Überpunkts machen (ans Ende) – oder mit elternId = null zum Überpunkt.
// Ein neuer Überpunkt kommt direkt unter seinen bisherigen Überpunkt.
export async function verschiebeEintrag(id, elternId) {
  const e = d.eintraege.find((x) => x.id === id);
  if (e.eltern_id === elternId) return;
  const alterEltern = e.eltern_id;
  if (elternId) {
    const kinder = kinderVon(elternId);
    const reihenfolge = kinder.length ? kinder[kinder.length - 1].reihenfolge + 1 : 0;
    await aendereEintrag(id, { eltern_id: elternId, reihenfolge });
  } else {
    e.eltern_id = null;
    const oben = oberpunkteVon(e.liste_id).filter((x) => x.id !== id);
    const stelle = oben.findIndex((x) => x.id === alterEltern) + 1; // direkt darunter
    oben.splice(stelle, 0, e);
    pruefe(await supabase.from('listen_eintraege').update({ eltern_id: null }).eq('id', id));
    await ordneNeu(oben.map((x) => x.id));
  }
}
