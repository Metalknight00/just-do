-- ==========================================================================
-- Just do - Rappels : appel de la fonction push-rappels toutes les 30 secondes
-- (v1.7.0 : la fin du minuteur Pomodoro doit partir a l'heure)
-- A lancer APRES rappels.sql et APRES avoir deploye la fonction.
-- __SECRET__ doit etre la meme valeur que le secret CRON_SECRET de la
-- fonction. Ne jamais mettre ce fichier rempli dans le depot.
-- ==========================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('justdo-rappels')
  where exists (select 1 from cron.job where jobname = 'justdo-rappels');

select cron.schedule('justdo-rappels', '30 seconds', $job$
  select net.http_post(
    url := 'https://ydkjxejhfwfxqjyxxfey.supabase.co/functions/v1/push-rappels',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', '__SECRET__'),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
$job$);
