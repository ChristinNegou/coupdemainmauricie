-- =============================================================================
-- Tâches planifiées — PROJET DE PRODUCTION SEULEMENT (pas une migration)
-- =============================================================================
-- À exécuter UNE FOIS dans Supabase → SQL Editor du projet de production, après la
-- mise en ligne du site. Remplacer les deux valeurs entre chevrons avant d'exécuter :
--   <DOMAINE>      ex. coupdemainmauricie.ca (sans https://, sans / final)
--   <CRON_SECRET>  la même valeur que la variable CRON_SECRET de Vercel
--
-- Le secret est rangé dans Supabase Vault (chiffré), pas en clair dans les tâches.

create extension if not exists pg_cron;
create extension if not exists pg_net;

select vault.create_secret('<CRON_SECRET>', 'cron_secret', 'Secret des routes /api/cron');

-- 1. Expiration des réservations non payées : toutes les 15 minutes (secours du webhook)
select cron.schedule(
  'expire-bookings',
  '*/15 * * * *',
  $$
  select net.http_get(
    url := 'https://<DOMAINE>/api/cron/expire-bookings',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    timeout_milliseconds := 30000
  );
  $$
);

-- 2. Rappels de la veille : tous les jours à 15 h UTC (10 h l'hiver, 11 h l'été à Montréal)
select cron.schedule(
  'send-reminders',
  '0 15 * * *',
  $$
  select net.http_get(
    url := 'https://<DOMAINE>/api/cron/send-reminders',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    timeout_milliseconds := 60000
  );
  $$
);

-- Vérifier : select jobname, schedule, active from cron.job;
-- Historique : select jobname, status, return_message, start_time
--              from cron.job_run_details order by start_time desc limit 20;
-- Réponses HTTP : select status_code, content from net._http_response order by created desc limit 10;
