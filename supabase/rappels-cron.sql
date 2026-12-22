-- ==========================================================================
-- Just do - Rappels : appel de la fonction push-rappels
-- Deja applique sur le projet Supabase du site (migrations « rappels_cron »
-- puis « rappels_cron_30s »), APRES rappels.sql, rappels-planning.sql et le
-- deploiement de la fonction.
-- Toutes les 30 secondes, push_has_due() regarde s'il y a quelque chose a
-- envoyer (creneau du planning, fin du Pomodoro, rappel du soir...) ; la
-- fonction serveur n'est appelee que dans ce cas.
-- Le secret partage avec la fonction est tire au hasard dans le coffre
-- (Vault) et lu au moment de l'appel : il n'est ecrit nulle part en clair.
-- ==========================================================================
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'),
  'justdo_cron_secret', 'Just do : secret de l''appel horaire de push-rappels')
 where not exists (select 1 from vault.secrets where name = 'justdo_cron_secret');

select cron.unschedule(jobname) from cron.job
 where jobname in ('justdo-rappels', 'justdo-menage');

select cron.schedule('justdo-rappels', '30 seconds', $job$
  select net.http_post(
    url := 'https://eluxmkhubmxrczeqllqd.supabase.co/functions/v1/push-rappels',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets
                         where name = 'justdo_cron_secret' limit 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  ) where public.push_has_due();
$job$);

-- Chaque nuit : rappels passes, et journal de pg_cron (2 880 lignes par jour)
select cron.schedule('justdo-menage', '17 3 * * *', $job$
  delete from public.push_plan where at < now() - interval '2 days';
  delete from cron.job_run_details where end_time < now() - interval '2 days';
$job$);
