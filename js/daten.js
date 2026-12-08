// Lädt und speichert Routinen und Habits in Supabase.
// Alle Daten liegen zusätzlich im Speicher (Objekt "d"), damit die App schnell reagiert.
import { supabase } from './supabase.js';
import { heute, plusTage, wochenStart, cssVar } from './hilfen.js';

export const d = {
  routinen: [],
  punkte: [],
  habits: [],
  routineHaken: new Set(), // Einträge "punktId|tag"
  habitHaken: new Map(),   // "habitId|tag" → gewählte Art (oder '')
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
  const [routinen, punkte, habits, rHaken, hHaken] = await Promise.all([
    alleZeilen('routinen'), alleZeilen('routine_punkte'), alleZeilen('habits'),
    alleZeilen('routine_haken'), alleZeilen('habit_haken'),
  ]);

  // Beim allerersten Start: Morgen- und Abendroutine sowie Sport anlegen
  if (routinen.length === 0 && habits.length === 0) {
    await legeStartwerteAn();
    return ladeAlles();
  }

  d.routinen = routinen.sort(nachReihenfolge);
  d.punkte = punkte.sort(nachReihenfolge);
  d.habits = habits.sort(nachReihenfolge);
  d.routineHaken = new Set(rHaken.map((h) => h.punkt_id + '|' + h.tag));
  d.habitHaken = new Map(hHaken.map((h) => [h.habit_id + '|' + h.tag, h.art || '']));
}

async function legeStartwerteAn() {
  pruefe(await supabase.from('routinen').insert([
    { name: 'Morgenroutine', farbe: cssVar('--habit-1'), reihenfolge: 0 },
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
