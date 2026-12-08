-- =========================================================
-- Schritt 6 (Teil 1): Erinnerungen und Push-Nachrichten
-- Einmal im Supabase SQL Editor ausführen.
-- =========================================================

-- Erweiterungen: pg_cron (Zeitplan, jede Minute) und pg_net (Anfragen aus der Datenbank)
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------
-- Erinnerungs-Einstellungen
-- ---------------------------------------------------------

-- Routinen: tägliche Erinnerung um eine Uhrzeit (leer = keine)
alter table routinen
  add column erinnerung_uhrzeit time,
  add column letzte_erinnerung  date;   -- an diesem Tag schon erinnert

-- Startwert: Morgenroutine täglich um 7:50, Abendroutine ohne Erinnerung
update routinen set erinnerung_uhrzeit = '07:50' where name = 'Morgenroutine';

-- Einmalige Todos: Erinnerung x Tage vorher um eine Uhrzeit (leer = keine)
alter table todos
  add column erinnerung_tage_vorher int not null default 0 check (erinnerung_tage_vorher between 0 and 7),
  add column erinnerung_uhrzeit     time,
  add column erinnert_am            timestamptz;   -- schon erinnert

-- Wiederkehrende Todos: Startwert am Vortag um 13:00 (gilt auch für die schon angelegten)
alter table todo_serien
  add column erinnerung_tage_vorher int not null default 1 check (erinnerung_tage_vorher between 0 and 7),
  add column erinnerung_uhrzeit     time default '13:00',
  add column erinnert_fuer          date;          -- für dieses Vorkommen schon erinnert

-- ---------------------------------------------------------
-- Push-Abos: ein Eintrag pro Gerät, auf dem Benachrichtigungen aktiviert sind
-- ---------------------------------------------------------
create table push_abos (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  geraet      text,
  erstellt_am timestamptz not null default now()
);

-- Knopf „Testnachricht senden“: Eintrag wird innerhalb einer Minute verschickt
create table test_nachrichten (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  erstellt_am timestamptz not null default now()
);

alter table push_abos        enable row level security;
alter table test_nachrichten enable row level security;

create policy "nur eigene Zeilen" on push_abos        for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "nur eigene Zeilen" on test_nachrichten for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on table public.push_abos, public.test_nachrichten to authenticated;

-- ---------------------------------------------------------
-- Interne Funktionen (nur für die Edge Function, nicht über die App erreichbar)
-- ---------------------------------------------------------
create schema if not exists intern;
revoke all on schema intern from public, anon, authenticated;

-- Ist dieser Tag ein Vorkommen der Serie? (wöchentlich, monatlich oder jährlich)
create or replace function intern.ist_vorkommen(s public.todo_serien, tag date)
returns boolean language sql stable as $$
  select case s.wiederholung
    when 'woche' then tag >= s.start_am and (tag - s.start_am) % 7 = 0
    else exists (
      select 1 from generate_series(0, 1200) n
      where (s.start_am + make_interval(months => n * case s.wiederholung when 'jahr' then 12 else 1 end))::date = tag)
  end
$$;

-- Text wie „Fällig morgen um 10:00“
create or replace function intern.faellig_text(faellig date, uhrzeit time, heute date)
returns text language sql immutable as $$
  select case faellig - heute
           when 0 then 'Fällig heute'
           when 1 then 'Fällig morgen'
           else 'Fällig am ' || to_char(faellig, 'DD.MM.')
         end
         || coalesce(' um ' || to_char(uhrzeit, 'HH24:MI'), '')
$$;

-- Liefert alle Nachrichten, die jetzt fällig sind, und merkt sie sich als verschickt.
-- Wird jede Minute aufgerufen. Fällt ein Lauf aus, wird bis zu 30 Minuten nachgeholt.
create or replace function intern.faellige_erinnerungen()
returns table (empfaenger uuid, ueberschrift text, nachricht text)
language plpgsql as $$
declare
  jetzt   timestamp := now() at time zone 'Europe/Berlin';
  heute   date      := (now() at time zone 'Europe/Berlin')::date;
  fenster interval  := interval '30 minutes';
begin
  -- 1) Testnachrichten
  return query
    with weg as (
      delete from public.test_nachrichten t returning t.user_id, t.erstellt_am
    )
    select w.user_id, 'Tracker'::text, 'Testnachricht: Benachrichtigungen funktionieren.'::text
    from weg w where w.erstellt_am > now() - interval '10 minutes';

  -- 2) Routinen (nicht, wenn schon alles abgehakt ist)
  return query
    with faellig as (
      update public.routinen r set letzte_erinnerung = heute
      where r.erinnerung_uhrzeit is not null
        and r.letzte_erinnerung is distinct from heute
        and heute + r.erinnerung_uhrzeit <= jetzt
        and heute + r.erinnerung_uhrzeit >  jetzt - fenster
      returning r.id, r.user_id, r.name
    ), stand as (
      select f.user_id, f.name,
        (select count(*) from public.routine_punkte p where p.routine_id = f.id) as alle,
        (select count(*) from public.routine_punkte p
           join public.routine_haken h on h.punkt_id = p.id and h.tag = heute
          where p.routine_id = f.id) as erledigt
      from faellig f
    )
    select s.user_id, s.name,
      case when s.alle = 0 then 'Zeit für deine ' || s.name
           else 'Noch ' || (s.alle - s.erledigt) || ' von ' || s.alle || ' Punkten offen' end
    from stand s
    where s.alle = 0 or s.erledigt < s.alle;

  -- 3) Einmalige Todos (nicht, wenn schon erledigt)
  return query
    with faellig as (
      update public.todos t set erinnert_am = now()
      where t.serie_id is null
        and t.erinnerung_uhrzeit is not null
        and t.erinnert_am is null
        and t.erledigt_am is null
        and (t.faellig_am - t.erinnerung_tage_vorher) + t.erinnerung_uhrzeit <= jetzt
        and (t.faellig_am - t.erinnerung_tage_vorher) + t.erinnerung_uhrzeit >  jetzt - fenster
      returning t.user_id, t.titel, t.faellig_am, t.uhrzeit
    )
    select f.user_id, f.titel, intern.faellig_text(f.faellig_am, f.uhrzeit, heute) from faellig f;

  -- 4) Wiederkehrende Todos: direkt aus der Serie berechnet,
  --    damit es auch klappt, wenn die App länger nicht geöffnet war
  return query
    with faellig as (
      update public.todo_serien s set erinnert_fuer = heute + s.erinnerung_tage_vorher
      where s.erinnerung_uhrzeit is not null
        and heute + s.erinnerung_uhrzeit <= jetzt
        and heute + s.erinnerung_uhrzeit >  jetzt - fenster
        and s.erinnert_fuer is distinct from heute + s.erinnerung_tage_vorher
        and intern.ist_vorkommen(s, heute + s.erinnerung_tage_vorher)
        -- nicht, wenn dieses Vorkommen schon erledigt ist
        and not exists (select 1 from public.todos t
                         where t.serie_id = s.id and t.faellig_am = heute + s.erinnerung_tage_vorher
                           and t.erledigt_am is not null)
        -- nicht, wenn dieses Vorkommen einzeln gelöscht wurde
        and not (coalesce(s.erzeugt_bis >= heute + s.erinnerung_tage_vorher, false)
                 and not exists (select 1 from public.todos t
                                  where t.serie_id = s.id and t.faellig_am = heute + s.erinnerung_tage_vorher))
      returning s.user_id, s.titel, heute + s.erinnerung_tage_vorher as faellig, s.uhrzeit
    )
    select f.user_id, f.titel, intern.faellig_text(f.faellig, f.uhrzeit, heute) from faellig f;
end
$$;

revoke all on all functions in schema intern from public, anon, authenticated;
