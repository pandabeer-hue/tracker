-- =========================================================
-- Listen, Teil 2: Über- und Unterpunkte, Notiz, Datum, Sortieren,
-- Emoji und Farbe für Listen; Notiz und Datum für Checklisten in Todos.
-- Einmal im Supabase SQL Editor ausführen.
-- =========================================================

-- Listen: Emoji und Farbe für die Kachel
alter table listen
  add column if not exists emoji text not null default '📋',
  add column if not exists farbe text not null default '#12A37F';

-- Listen-Punkte: Unterpunkt von (leer = Überpunkt), Reihenfolge, Notiz, Datum, Farbe
alter table listen_eintraege
  add column if not exists eltern_id   uuid references listen_eintraege on delete cascade,
  add column if not exists reihenfolge int not null default 0,
  add column if not exists notiz       text,
  add column if not exists datum       date,
  add column if not exists uhrzeit     time,
  add column if not exists farbe       text;   -- nur bei Überpunkten

-- Checklisten in Todos: Notiz und Datum
alter table todo_punkte
  add column if not exists notiz   text,
  add column if not exists datum   date,
  add column if not exists uhrzeit time;
