-- =========================================================
-- Schritt 5: Tabellen für Todos
-- Einmal im Supabase SQL Editor ausführen.
-- =========================================================

-- Wiederkehrende Todos (z. B. Uni-Aufgaben): Vorlage für die einzelnen Vorkommen
create table todo_serien (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  titel        text not null,
  wiederholung text not null default 'woche' check (wiederholung in ('woche', 'monat', 'jahr')),
  start_am     date not null,   -- erstes Vorkommen (legt auch den Wochentag fest)
  uhrzeit      time,            -- optional, z. B. Abgabe um 10:00
  erzeugt_bis  date,            -- bis zu diesem Tag wurden Vorkommen angelegt
  erstellt_am  timestamptz not null default now()
);

-- Todos: einzelne Aufgaben und die Vorkommen der wiederkehrenden Todos
create table todos (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  titel       text not null,
  faellig_am  date not null,
  uhrzeit     time,             -- optional; danach gilt das Todo als verpasst
  erledigt_am timestamptz,      -- leer = noch offen
  serie_id    uuid references todo_serien on delete cascade,
  erstellt_am timestamptz not null default now(),
  unique (serie_id, faellig_am)  -- jedes Vorkommen nur einmal
);

-- Row Level Security: Jedes Konto sieht nur seine eigenen Zeilen
alter table todo_serien enable row level security;
alter table todos       enable row level security;

create policy "nur eigene Zeilen" on todo_serien for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "nur eigene Zeilen" on todos       for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Rechte: Angemeldete Nutzer dürfen die Tabellen über die App benutzen
grant select, insert, update, delete on table public.todo_serien, public.todos to authenticated;
