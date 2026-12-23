-- =========================================================
-- Notiz zu einem Todo
-- Einmal im Supabase SQL Editor ausführen.
-- =========================================================
alter table todos add column if not exists notiz text;
