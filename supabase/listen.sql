-- =========================================================
-- Checklisten in Todos und eigene Listen (z. B. Einkaufen)
-- Einmal im Supabase SQL Editor ausführen.
-- =========================================================

-- Checklisten-Punkte in einem Todo (z. B. Todo „Einkaufen“: Milch, Brot …)
create table todo_punkte (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  todo_id     uuid not null references todos on delete cascade,
  text        text not null,
  erledigt    boolean not null default false,
  reihenfolge int not null default 0,
  erstellt_am timestamptz not null default now()
);

-- Eigene Listen (z. B. „Einkaufen“, „Geschenkideen“)
create table listen (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  name        text not null,
  erstellt_am timestamptz not null default now()
);

-- Einträge der eigenen Listen (ohne Datum)
create table listen_eintraege (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  liste_id    uuid not null references listen on delete cascade,
  text        text not null,
  erledigt_am timestamptz,      -- leer = noch offen
  erstellt_am timestamptz not null default now()
);

-- Row Level Security: Jedes Konto sieht nur seine eigenen Zeilen
alter table todo_punkte      enable row level security;
alter table listen           enable row level security;
alter table listen_eintraege enable row level security;

create policy "nur eigene Zeilen" on todo_punkte      for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "nur eigene Zeilen" on listen           for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "nur eigene Zeilen" on listen_eintraege for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Rechte: Angemeldete Nutzer dürfen die Tabellen über die App benutzen
grant select, insert, update, delete on table
  public.todo_punkte, public.listen, public.listen_eintraege to authenticated;
