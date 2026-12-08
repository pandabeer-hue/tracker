-- =========================================================
-- Schritt 6 (Teil 2): Zeitplan – jede Minute die Edge Function aufrufen
-- Erst ausführen, wenn die Edge Function „erinnerungen“ angelegt ist
-- und ihre Secrets eingetragen sind.
--
-- WICHTIG: Ersetze unten HIER_CRON_GEHEIMNIS_EINFUEGEN durch das Cron-Geheimnis
-- (im SQL Editor, NICHT hier im Repository speichern!).
-- =========================================================

-- 1) Geheimnis sicher in Supabase Vault ablegen
select vault.create_secret('HIER_CRON_GEHEIMNIS_EINFUEGEN', 'cron_geheimnis');

-- 2) Jede Minute die Edge Function aufrufen (mit dem Geheimnis als Ausweis)
select cron.schedule(
  'erinnerungen-senden',
  '* * * * *',
  $$
  select net.http_post(
    url     := 'https://epauckazmjegpgniyzal.supabase.co/functions/v1/erinnerungen',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-geheimnis', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_geheimnis')
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
  $$
);
