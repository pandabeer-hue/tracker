// Farbabstufung für halb erledigte Routinen.
// Die Grenzen lassen sich hier leicht ändern:
// "ab" = Anteil erledigter Unterpunkte, "staerke" = wie kräftig die Farbe ist (in %).
export const STUFEN = [
  { ab: 1.0, staerke: 100 }, // 100 %: volle Farbe
  { ab: 0.8, staerke: 75 },  // ab 80 %: kräftig
  { ab: 0.4, staerke: 50 },  // 40 bis 79 %: mittel
  { ab: 0.0, staerke: 25 },  // unter 40 %: hell
];

// Liefert die passende (hellere) Farbe für einen Anteil zwischen 0 und 1
export function abgestufteFarbe(farbe, anteil) {
  const stufe = STUFEN.find((s) => anteil >= s.ab);
  if (stufe.staerke === 100) return farbe;
  // mischt die Farbe mit der Kartenfarbe → hellerer Ton (klappt später auch im dunklen Modus)
  return `color-mix(in srgb, ${farbe} ${stufe.staerke}%, var(--farbe-karte))`;
}
