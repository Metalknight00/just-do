-- ==========================================================================
-- Just do - Rappels v2 (v1.7.0) : fin du minuteur + rappel quotidien de l'objectif
-- A lancer en un seul bloc dans le SQL Editor de Supabase, APRES rappels.sql.
-- Peut etre relance sans risque.
--  - timer_end / timer_kind : quand le minuteur de CET appareil finit
--    (le serveur envoie « Pause ! » ou « Au travail » a ce moment-la) ;
--  - goal_hour / last_goal : heure du rappel quotidien de l'objectif
--    (null = desactive). Le texte de l'objectif n'est PAS envoye au serveur :
--    le telephone l'ajoute lui-meme a la notification.
-- ==========================================================================

alter table public.push_subs add column if not exists timer_end  timestamptz;
alter table public.push_subs add column if not exists timer_kind text;
alter table public.push_subs add column if not exists goal_hour  integer;
alter table public.push_subs add column if not exists last_goal  date;

alter table public.push_subs drop constraint if exists push_subs_timer_kind_chk;
alter table public.push_subs add constraint push_subs_timer_kind_chk
  check (timer_kind is null or timer_kind in ('focus', 'brk'));
alter table public.push_subs drop constraint if exists push_subs_goal_hour_chk;
alter table public.push_subs add constraint push_subs_goal_hour_chk
  check (goal_hour is null or goal_hour between 0 and 23);

-- minuteur demarre (p_end = fin prevue) ou arrete (p_end = null)
create or replace function public.push_timer(p_endpoint text, p_end timestamptz, p_kind text)
returns void
language sql security definer set search_path = public as $$
  update public.push_subs set
    timer_end  = case when p_end between now() and now() + interval '5 hours' then p_end end,
    timer_kind = case when p_end between now() and now() + interval '5 hours'
                       and p_kind in ('focus', 'brk') then p_kind end
  where endpoint = p_endpoint;
$$;

-- heure du rappel de l'objectif (null = pas de rappel)
create or replace function public.push_goal(p_endpoint text, p_hour integer)
returns void
language sql security definer set search_path = public as $$
  update public.push_subs set
    goal_hour = case when p_hour between 0 and 23 then p_hour end
  where endpoint = p_endpoint;
$$;

revoke all on function public.push_timer(text, timestamptz, text) from public;
revoke all on function public.push_goal(text, integer) from public;
grant execute on function public.push_timer(text, timestamptz, text) to anon, authenticated;
grant execute on function public.push_goal(text, integer) to anon, authenticated;

-- Qui doit recevoir quoi MAINTENANT :
--  'serie'       : a l'heure du rappel du soir, rien fait aujourd'hui, serie en cours
--  'bilan'       : le dimanche a 19 h
--  'voeu'        : chaque jour a goal_hour (heure locale)
--  'focus'/'brk' : le minuteur de l'appareil vient de finir (10 min max de retard)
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
     and (s.last_bilan is null or s.last_bilan < s.lt::date)
  union all
  select s.endpoint, s.p256dh, s.auth, s.lang, s.streak, 'voeu', s.lt::date
    from s
   where s.goal_hour is not null and extract(hour from s.lt) = s.goal_hour
     and (s.last_goal is null or s.last_goal < s.lt::date)
  union all
  select s.endpoint, s.p256dh, s.auth, s.lang, s.streak, s.timer_kind, s.lt::date
    from s
   where s.timer_end is not null and s.timer_kind is not null
     and s.timer_end <= now() and s.timer_end > now() - interval '10 minutes';
$$;
revoke all on function public.push_due() from public, anon, authenticated;
grant execute on function public.push_due() to service_role;

-- minuteurs trop vieux (appareil eteint, envoi rate) : on nettoie
update public.push_subs set timer_end = null, timer_kind = null
 where timer_end is not null and timer_end <= now() - interval '10 minutes';
