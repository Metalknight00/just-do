-- ==========================================================================
-- Just do - Rappels (notifications) : abonnements + fonctions
-- A lancer en un seul bloc dans le SQL Editor de Supabase.
-- La planification horaire (pg_cron) est dans un fichier a part, qui
-- contient le secret : il n'est PAS dans le depot.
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
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;

-- fuseau inconnu -> UTC
create or replace function public.push_tz(p text) returns text
language sql stable as $$
  select coalesce((select name from pg_timezone_names where name = p limit 1), 'UTC');
$$;

-- abonnement (cree ou mis a jour) : le telephone n'a acces a rien d'autre
create or replace function public.push_save(
  p_endpoint text, p_p256dh text, p_auth text, p_hour integer,
  p_tz text, p_lang text, p_last_active date, p_streak integer
) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.push_subs as s (endpoint, p256dh, auth, user_id, tz, lang, remind_hour,
                                     last_active, streak, updated_at)
  values (p_endpoint, p_p256dh, p_auth, auth.uid(), public.push_tz(p_tz),
          case when p_lang = 'en' then 'en' else 'fr' end,
          least(greatest(coalesce(p_hour, 20), 0), 23),
          p_last_active, least(greatest(coalesce(p_streak, 0), 0), 100000), now())
  on conflict (endpoint) do update set
    p256dh = excluded.p256dh, auth = excluded.auth,
    user_id = coalesce(auth.uid(), s.user_id), tz = excluded.tz, lang = excluded.lang,
    remind_hour = excluded.remind_hour,
    last_active = greatest(s.last_active, excluded.last_active),
    streak = excluded.streak, fails = 0, updated_at = now();
end
$$;

-- apres chaque action : jour actif + serie (aucun rappel inutile le soir)
create or replace function public.push_ping(
  p_endpoint text, p_tz text, p_lang text, p_last_active date, p_streak integer
) returns void
language sql security definer set search_path = public as $$
  update public.push_subs set
    tz = public.push_tz(p_tz),
    lang = case when p_lang = 'en' then 'en' else 'fr' end,
    last_active = greatest(last_active, p_last_active),
    streak = least(greatest(coalesce(p_streak, 0), 0), 100000),
    updated_at = now()
  where endpoint = p_endpoint;
$$;

create or replace function public.push_delete(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from public.push_subs where endpoint = p_endpoint;
$$;

revoke all on function public.push_save(text, text, text, integer, text, text, date, integer) from public;
revoke all on function public.push_ping(text, text, text, date, integer) from public;
revoke all on function public.push_delete(text) from public;
grant execute on function public.push_save(text, text, text, integer, text, text, date, integer) to anon, authenticated;
grant execute on function public.push_ping(text, text, text, date, integer) to anon, authenticated;
grant execute on function public.push_delete(text) to anon, authenticated;

-- Qui doit recevoir quoi MAINTENANT (appelee par la fonction serveur
-- push-rappels avec la cle service, jamais par l'app) :
--  'serie' : a l'heure du rappel, rien fait aujourd'hui, serie en cours
--            (actif hier ou avant-hier : un joker peut encore la sauver)
--  'bilan' : le dimanche a 19 h, heure locale
create or replace function public.push_due()
returns table (endpoint text, p256dh text, auth text, lang text, streak integer, kind text, local_day date)
language sql stable security definer set search_path = public as $$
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
revoke all on function public.push_due() from public, anon, authenticated;
grant execute on function public.push_due() to service_role;
