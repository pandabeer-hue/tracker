# Tracker-App

Persönliche Web-App (PWA) für iPhone und iPad: Routinen, Habits, Kalender und Todos.
Nur eine Person nutzt sie. Sprache der Oberfläche: Deutsch.

## Arbeitsweise mit mir

- Ich bin Einsteiger ohne Programmiererfahrung. Erkläre jeden Schritt in einfachem Deutsch.
- Immer nur einen Schritt des Bauplans auf einmal. Danach teste ich auf dem iPhone, bevor es weitergeht.
- Frag nach, bevor du größere Entscheidungen triffst oder vom Plan abweichst.
- Halte den Code einfach und lesbar. Kurze Kommentare auf Deutsch.
- Sag mir genau, was ich selbst tun muss (Klicks in Supabase oder GitHub, Werte kopieren).

## Technik

- Frontend: HTML, CSS und JavaScript (ES-Module), ohne Build-Schritt. Bibliotheken per CDN.
- Hosting: GitHub Pages aus einem öffentlichen Repository.
- Backend: Supabase (Free-Plan, Region West EU / Irland): Auth mit E-Mail und Passwort, Postgres-Datenbank, Edge Function, Supabase Cron.
- Row Level Security auf allen Tabellen: Jedes Konto sieht nur seine eigenen Zeilen.
- PWA: manifest.json (display: standalone) und Service Worker, damit die App auf dem Home-Bildschirm läuft und Push empfangen kann.
- Push: Web Push mit VAPID. Supabase Cron startet jede Minute eine Edge Function, die fällige Erinnerungen verschickt.
- Zeitzone für alle Tage, Wochen und Erinnerungen: Europe/Berlin. Wochen beginnen am Montag.
- Offline-Betrieb ist nicht nötig.

### Sicherheit

- Niemals geheime Schlüssel ins Repository: kein Datenbank-Passwort, kein service_role- oder Secret-Key, kein privater VAPID-Schlüssel.
- Im Frontend sind nur die Projekt-URL und der öffentliche (anon/publishable) Schlüssel erlaubt.
- Geheimnisse gehören in die Secrets der Supabase Edge Functions bzw. in Supabase Vault.
- .gitignore für lokale Dateien mit Schlüsseln anlegen.

## Aufbau und Design

- Leiste unten mit vier Reitern: Heute, Kalender, Todos, Einstellungen.
- Bildschirm Heute, von oben nach unten:
  1. roter Kasten „Wichtig“ (nur sichtbar, wenn Überfälliges da ist)
  2. die letzten sieben Tage mit farbigen Punkten
  3. Morgen- und Abendroutine zum Abhaken
  4. Habits
  5. Todos des Tages
- Stil „Klar“: hell und aufgeräumt, Farbe kommt nur von den Habits (Ausnahme: selbst gewählte Farben von Listen und Überpunkten in Listen).
- Alle Farben, Schriften und Abstände als CSS-Variablen an EINER Stelle, damit sich das Design später leicht ändern lässt (auch ein dunkler Modus).

Startwerte für die Design-Variablen:

| Variable | Wert |
| --- | --- |
| Hintergrund | #F5F6F8 |
| Karten | #FFFFFF, Rand 1px #E7E9EE, Radius 16px |
| Text | #16181D |
| Text gedämpft | #646B78 |
| Akzent (aktiver Reiter) | #0B7A5F |
| Schrift | Inter (Google Fonts), sonst system-ui |
| Habit-Farben (Vorschläge) | #12A37F, #6E62E5, #F08A24, #E0457B |

Touch-Flächen mindestens 44px. Echte Buttons und Labels für Barrierefreiheit.

## Routinen und Habits

- Routinen (Morgen, Abend) bestehen aus Unterpunkten, die ich selbst anlege und abhake.
- Routinen und Habits haben je eine eigene, selbst gewählte Farbe und erscheinen im Kalender.
- Halb erledigte Routine: hellerer Farbton nach Anteil erledigter Unterpunkte:
  - unter 40 %: hell
  - 40 bis 79 %: mittel
  - ab 80 %: kräftig
  - 100 %: volle Farbe
  Die Grenzen sollen später leicht änderbar sein.
- Habits lege ich selbst mit Name und Farbe an.
- Ziel pro Habit: standardmäßig täglich, alternativ „x-mal pro Woche“.
  - Ist die Anzahl in einer Woche erreicht, gilt die Woche als geschafft.
  - Weiteres Abhaken bleibt möglich, nichts wird ausgegraut. Jeder erledigte Tag erscheint im Kalender.
- Serie: tägliche Habits zählen Tage in Folge.
- Sport ist EIN Habit mit EINER Farbe. Beim Abhaken wähle ich „Gym“ oder „Laufen/Radfahren“; die Art wird gespeichert und in den Details gezeigt.
- Nachtragen: Vergangene Tage lassen sich unbegrenzt nachträglich abhaken.

## Kalender

- Standardansicht: Monatskalender. Pro Tag ein farbiger Punkt pro erledigter Routine bzw. erledigtem Habit, halb erledigte Routinen im helleren Ton.
- Tippen auf eine Routine oder einen Habit öffnet die Detailansicht: Raster mit einem Kästchen pro Tag (wie GitHub-Beitragsraster).
  - Zeitraum wählbar: Wochen, Monate, Jahre. Längere Zeiträume erst, wenn die App so lange genutzt wird.
  - Bei Wochenzielen zusätzlich: in wie vielen Wochen das Ziel erreicht wurde.

## Todos

Getrennt von Routinen und Habits, nicht im Kalender.

- Tages-Todos: Was nicht erledigt ist, rutscht automatisch auf den nächsten Tag und wird rot als wichtig markiert.
- Wiederkehrende Todos (z. B. Uni-Aufgaben): Tag und Uhrzeit wählbar, Wiederholung wöchentlich, monatlich oder jährlich (zuerst wird nur wöchentlich gebraucht).
- Verpasste wiederkehrende Todos rutschen NICHT in die nächste Woche, sondern landen unter „Wichtig“. Jedes Vorkommen ist eine eigene Aufgabe: Das verpasste steht unter „Wichtig“, das neue erscheint normal.
- Bereich „Wichtig“: sammelt alle überfälligen Todos, älteste oben, mit „seit“-Datum (z. B. „Übungsblatt 7 · seit Mo, 30.11.“).
  - Auf Heute als roter Kasten ganz oben, nur wenn nicht leer.
  - Im Reiter Todos ganz oben, darunter „Diese Woche“ und „Später“.
- Checkliste in einem Todo (z. B. „Einkaufen“: Milch, Brot): Unterpunkte stehen unter dem Todo und werden dort abgehakt. Angelegt werden sie im Bearbeiten-Fenster. Tippen auf einen Unterpunkt öffnet „Details“ (Notiz, Datum). Das Todo selbst hake ich von Hand ab. Nur bei einzelnen Todos, nicht bei wiederkehrenden.
- Notiz zu einem Todo (optional, mehrzeilig): wird im Bearbeiten-Fenster geschrieben; in der Liste zeigt 📝, dass eine Notiz da ist. Nur bei einzelnen Todos.
- Eigene Listen (z. B. „Diese Woche“, „Einkaufen“):
  - Im Reiter Todos oben ein Umschalter „Aufgaben | Listen“. Unter „Listen“ Kacheln mit Emoji, Farbe und Anzahl offener Punkte; Tippen öffnet die Liste als eigene Seite.
  - Über- und Unterpunkte (eine Ebene, „Einrücken“): Unterpunkte stehen eingerückt mit einer farbigen Linie in der Farbe des Überpunkts; Überpunkte zeigen den Fortschritt (z. B. 1/3). Neuer Punkt über das Feld unten in der Liste, mit ⇥ als Unterpunkt des letzten Überpunkts.
  - Tippen auf einen Punkt öffnet „Details“: Titel, Notiz, optionales Datum mit Uhrzeit, „Gehört zu“, Farbe (nur Überpunkte), Löschen. In der Liste nur kleine Hinweise (Datum, 📝); vergangenes Datum rot.
  - Das Datum ist nur eine Info in der Liste: Listen-Punkte erscheinen nicht auf „Heute“ und nicht unter „Wichtig“.
  - Menü „···“: Sortieren (am Griff ≡ ziehen, ⇥/⇤ für die Ebene), Name/Emoji/Farbe, Liste löschen.
  - Abgehakter Überpunkt hakt seine Unterpunkte mit ab. Abgehakte Punkte bleiben 24 Stunden durchgestrichen stehen und werden dann gelöscht.

## Erinnerungen

- Push nur aufs iPhone (nicht aufs iPad).
- Pro Routine und pro Todo einstellbar, ob und wann erinnert wird.
- Startwerte:
  - Morgenroutine: täglich um 7:50
  - Abendroutine: keine Erinnerung
  - Uni-Aufgaben (wiederkehrende Todos): am Vortag um 13:00
- iOS: Push funktioniert nur, wenn die App auf dem Home-Bildschirm liegt. Die Erlaubnis wird über einen Knopf „Benachrichtigungen aktivieren“ in den Einstellungen angefragt.

## Anmeldung und Geräte

- E-Mail und Passwort über Supabase Auth.
- iPhone und iPad zeigen dieselben Daten.

## Bauplan

Nach jedem Schritt teste ich auf dem iPhone.

1. Konten anlegen: Supabase und GitHub (mache ich selbst, du führst mich).
2. Grundgerüst: Leiste mit vier Reitern, Design „Klar“, Anmeldung, PWA-Manifest, Veröffentlichung über GitHub Pages.
3. Routinen und Habits: anlegen, abhaken, nachtragen, Wochenziele, Sport.
4. Kalender: Monatsansicht und Detailraster.
5. Todos: Übertrag, Wiederholung, Bereich „Wichtig“.
6. Erinnerungen: Push-Nachrichten aufs iPhone.
7. Feinschliff.

## Offene Punkte

- Unterpunkte der Routinen trage ich später in der App ein.
- Grenzen der Farbabstufung nach den ersten Wochen prüfen.
