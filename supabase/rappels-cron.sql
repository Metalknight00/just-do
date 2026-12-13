-- ==========================================================================
-- Just do - Rappels : appel de la fonction push-rappels toutes les heures
-- Deja applique sur le projet Supabase du site (migration « rappels_cron »),
-- APRES rappels.sql et le deploiement de la fonction.
-- Le secret partage avec la fonction est tire au hasard dans le coffre
-- (Vault) et lu au moment de l'appel : il n'est ecrit nulle part en clair.
-- ==========================================================================
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'),
  'justdo_cron_secret', 'Just do : secret de l''appel horaire de push-rappels')
 where not exists (select 1 from vault.secrets where name = 'justdo_cron_secret');

select cron.unschedule('justdo-rappels')
  where exists (select 1 from cron.job where jobname = 'justdo-rappels');

select cron.schedule('justdo-rappels', '2 * * * *', $job$
  select net.http_post(
    url := 'https://eluxmkhubmxrczeqllqd.supabase.co/functions/v1/push-rappels',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets
                         where name = 'justdo_cron_secret' limit 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
$job$);
