-- ==========================================================================
-- Just do - Rappels (notifications Web Push) : abonnements + fonctions
-- Deja applique sur le projet Supabase du site (migration « rappels »).
-- Les cles VAPID (publique et privee) et le secret de l'appel horaire sont
-- dans le coffre de Supabase (Vault) : jamais dans le depot, jamais dans
-- l'appli. La fonction serveur push-rappels cree les cles VAPID la premiere
-- fois ; l'appli ne lit que la cle publique (push_vapid_public).
-- ==========================================================================

create table if not exists public.push_subs (
  endpoint    text primary key check (
    length(endpoint) < 1000 and endpoint ~ ('^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|'
      || 'web\.push\.apple\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/')),
  p256dh      text not null check (length(p256dh) between 40 and 200),
  auth        text not null check (length(auth) between 10 and 100),
  user_id     uuid references auth.users (id) on delete set null,
  tz          text not null default 'UTC',
  lang        text not null default 'fr' check (lang in ('fr', 'en')),
  remind_hour integer not null default 20 check (remind_hour between 0 and 23),
  last_active date,
  streak      integer not null default 0 check (streak between 0 and 100000),
  last_sent   date,
  last_bilan  date,
  fails       integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists push_subs_user_idx on public.push_subs (user_id);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;

-- fuseau inconnu -> UTC
create or replace function public.push_tz(p text) returns text
language sql stable set search_path = '' as $$
  select coalesce((select name from pg_catalog.pg_timezone_names where name = p limit 1), 'UTC');
$$;

-- abonnement (cree ou mis a jour) : le telephone n'a acces a rien d'autre
create or replace function public.push_save(
  p_endpoint text, p_p256dh text, p_auth text, p_hour integer,
  p_tz text, p_lang text, p_last_active date, p_streak integer
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.push_subs as s (endpoint, p256dh, auth, user_id, tz, lang, remind_hour,
                                     last_active, streak, updated_at)
  values (p_endpoint, p_p256dh, p_auth, (select auth.uid()), public.push_tz(p_tz),
          case when p_lang = 'en' then 'en' else 'fr' end,
          least(greatest(coalesce(p_hour, 20), 0), 23),
          p_last_active, least(greatest(coalesce(p_streak, 0), 0), 100000), now())
  on conflict (endpoint) do update set
    p256dh = excluded.p256dh, auth = excluded.auth,
    user_id = coalesce((select auth.uid()), s.user_id), tz = excluded.tz, lang = excluded.lang,
    remind_hour = excluded.remind_hour,
    last_active = greatest(s.last_active, excluded.last_active),
    streak = excluded.streak, fails = 0, updated_at = now();
end
$$;

-- apres chaque action : jour actif + serie (aucun rappel inutile le soir)
create or replace function public.push_ping(
  p_endpoint text, p_tz text, p_lang text, p_last_active date, p_streak integer
) returns void
language sql security definer set search_path = '' as $$
  update public.push_subs set
    tz = public.push_tz(p_tz),
    lang = case when p_lang = 'en' then 'en' else 'fr' end,
    last_active = greatest(last_active, p_last_active),
    streak = least(greatest(coalesce(p_streak, 0), 0), 100000),
    updated_at = now()
  where endpoint = p_endpoint;
$$;

create or replace function public.push_delete(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.push_subs where endpoint = p_endpoint;
$$;

-- Qui doit recevoir quoi MAINTENANT (appelee par la fonction serveur
-- push-rappels, jamais par l'appli) :
--  'serie' : a l'heure du rappel, rien fait aujourd'hui, serie en cours
--            (actif hier ou avant-hier : un joker peut encore la sauver)
--  'bilan' : le dimanche a 19 h, heure locale
create or replace function public.push_due()
returns table (endpoint text, p256dh text, auth text, lang text, streak integer, kind text, local_day date)
language sql stable security definer set search_path = '' as $$
  with s as (
    select p.*, (now() at time zone p.tz) as lt from public.push_subs p where p.fails < 5
  )
  select s.endpoint, s.p256dh, s.auth, s.lang, s.streak, 'serie', s.lt::date
    from s
   where extract(hour from s.lt) = s.remind_hour
     and s.streak > 0
     and s.last_active is not null
     and s.last_active < s.lt::date
     and s.last_active >= s.lt::date - 2
     and (s.last_sent is null or s.last_sent < s.lt::date)
  union all
  select s.endpoint, s.p256dh, s.auth, s.lang, s.streak, 'bilan', s.lt::date
    from s
   where extract(isodow from s.lt) = 7 and extract(hour from s.lt) = 19
     and (s.last_bilan is null or s.last_bilan < s.lt::date);
$$;

-- Cle publique VAPID : la seule chose que l'appli lit du coffre
create or replace function public.push_vapid_public() returns text
language sql stable security definer set search_path = '' as $$
  select s.decrypted_secret from vault.decrypted_secrets s
   where s.name = 'justdo_vapid_public' limit 1;
$$;

-- Pour la fonction serveur seulement (cle service) :
create or replace function public.push_vapid_keys()
returns table (pub text, priv text)
language sql stable security definer set search_path = '' as $$
  select (select s.decrypted_secret from vault.decrypted_secrets s
           where s.name = 'justdo_vapid_public' limit 1),
         (select s.decrypted_secret from vault.decrypted_secrets s
           where s.name = 'justdo_vapid_private' limit 1);
$$;

-- premiere fois seulement : range les cles creees par la fonction serveur
create or replace function public.push_vapid_set(p_pub text, p_priv text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from vault.secrets s where s.name = 'justdo_vapid_public') then
    return false;
  end if;
  if p_pub !~ '^[A-Za-z0-9_-]{87}$' or p_priv !~ '^[A-Za-z0-9_-]{43}$' then
    raise exception 'bad_keys' using errcode = '22023';
  end if;
  perform vault.create_secret(p_priv, 'justdo_vapid_private', 'Just do : cle VAPID privee des rappels');
  perform vault.create_secret(p_pub, 'justdo_vapid_public', 'Just do : cle VAPID publique des rappels');
  return true;
end
$$;

-- l'appel horaire (pg_cron) donne le bon secret ?
create or replace function public.push_cron_ok(p_secret text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select s.decrypted_secret = p_secret from vault.decrypted_secrets s
                    where s.name = 'justdo_cron_secret' limit 1), false);
$$;

revoke all on function public.push_tz(text) from public;
revoke all on function public.push_save(text, text, text, integer, text, text, date, integer) from public;
revoke all on function public.push_ping(text, text, text, date, integer) from public;
revoke all on function public.push_delete(text) from public;
revoke all on function public.push_vapid_public() from public;
revoke all on function public.push_due() from public, anon, authenticated;
revoke all on function public.push_vapid_keys() from public, anon, authenticated;
revoke all on function public.push_vapid_set(text, text) from public, anon, authenticated;
revoke all on function public.push_cron_ok(text) from public, anon, authenticated;
grant execute on function public.push_tz(text) to anon, authenticated, service_role;
grant execute on function public.push_save(text, text, text, integer, text, text, date, integer) to anon, authenticated;
grant execute on function public.push_ping(text, text, text, date, integer) to anon, authenticated;
grant execute on function public.push_delete(text) to anon, authenticated;
grant execute on function public.push_vapid_public() to anon, authenticated;
grant execute on function public.push_due() to service_role;
grant execute on function public.push_vapid_keys() to service_role;
grant execute on function public.push_vapid_set(text, text) to service_role;
grant execute on function public.push_cron_ok(text) to service_role;
