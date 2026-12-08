-- =========================================================
-- Schritt 3: Tabellen für Routinen und Habits
-- Einmal im Supabase SQL Editor ausführen.
-- =========================================================

-- Routinen (z. B. Morgenroutine, Abendroutine)
create table routinen (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null,
  farbe       text not null,
  reihenfolge int  not null default 0,
  erstellt_am timestamptz not null default now()
);

-- Unterpunkte einer Routine
create table routine_punkte (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  routine_id  uuid not null references routinen on delete cascade,
  name        text not null,
  reihenfolge int  not null default 0,
  erstellt_am timestamptz not null default now()
);

-- Abgehakte Unterpunkte: eine Zeile pro Unterpunkt und Tag
create table routine_haken (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null default auth.uid() references auth.users on delete cascade,
  punkt_id uuid not null references routine_punkte on delete cascade,
  tag      date not null,
  unique (punkt_id, tag)
);

-- Habits. ziel_pro_woche leer = täglich, sonst x-mal pro Woche.
-- arten: Auswahl beim Abhaken (z. B. Gym, Laufen/Radfahren), leer = keine Auswahl
create table habits (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users on delete cascade,
  name           text not null,
  farbe          text not null,
  ziel_pro_woche int  check (ziel_pro_woche between 1 and 7),
  arten          text[] not null default '{}',
  reihenfolge    int  not null default 0,
  erstellt_am    timestamptz not null default now()
);

-- Abgehakte Habits: eine Zeile pro Habit und Tag (mit gewählter Art)
create table habit_haken (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null default auth.uid() references auth.users on delete cascade,
  habit_id uuid not null references habits on delete cascade,
  tag      date not null,
  art      text,
  unique (habit_id, tag)
);

-- ---------------------------------------------------------
-- Row Level Security: Jedes Konto sieht nur seine eigenen Zeilen
-- ---------------------------------------------------------
alter table routinen       enable row level security;
alter table routine_punkte enable row level security;
alter table routine_haken  enable row level security;
alter table habits         enable row level security;
alter table habit_haken    enable row level security;

create policy "nur eigene Zeilen" on routinen       for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "nur eigene Zeilen" on routine_punkte for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "nur eigene Zeilen" on routine_haken  for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "nur eigene Zeilen" on habits         for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "nur eigene Zeilen" on habit_haken    for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------
-- Rechte: Angemeldete Nutzer dürfen die Tabellen über die App benutzen
-- (bei neuen Supabase-Projekten nötig; RLS oben schränkt auf eigene Zeilen ein)
-- ---------------------------------------------------------
grant select, insert, update, delete on table
  public.routinen, public.routine_punkte, public.routine_haken,
  public.habits, public.habit_haken
to authenticated;
