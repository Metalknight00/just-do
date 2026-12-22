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
-- pg_cron note chaque passage dans cron.job_run_details, avec la commande :
-- elle tient dans push_tick() pour que chaque ligne reste courte (environ
-- 0,5 Mo par jour en tout).
-- ==========================================================================
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'),
  'justdo_cron_secret', 'Just do : secret de l''appel horaire de push-rappels')
 where not exists (select 1 from vault.secrets where name = 'justdo_cron_secret');

create or replace function public.push_tick() returns bigint
language sql volatile security definer set search_path = '' as $$
  select net.http_post(
    url := 'https://eluxmkhubmxrczeqllqd.supabase.co/functions/v1/push-rappels',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets
                         where name = 'justdo_cron_secret' limit 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  ) where public.push_has_due();
$$;
revoke all on function public.push_tick() from public, anon, authenticated;

select cron.schedule('justdo-rappels', '30 seconds', 'select public.push_tick()');
