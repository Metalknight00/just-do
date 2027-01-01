-- ==========================================================================
-- Just do - Rappels du planning, programme du matin, fin du minuteur (v1.8.0)
-- Deja applique sur le projet Supabase du site (migration
-- « rappels_planning »), apres rappels.sql. Peut etre relance sans risque.
--
-- push_subs (un appareil abonne) gagne :
--   remind_hour             peut etre null : pas de rappel du soir ni de bilan
--   goal_hour, last_goal    heure du programme du matin (null = non)
--   timer_end, timer_kind   fin prevue du minuteur Pomodoro de l'appareil
--   plan_on, _lead, _kinds  rappels du planning : oui/non, avance, types
--   plan_last               dernier envoi du planning (jamais deux fois le meme)
--   fail_until              service de notifications en panne : on attend
--   test_at                 bouton « Envoyer un test »
-- push_plan : quoi faire et quand, pour les 14 jours a venir. L'appli calcule
-- la liste (cours, revisions, sport, taches, vacances) et l'envoie :
--   - avec un compte, elle vaut pour tous les appareils du compte : un
--     changement fait sur l'ordinateur met a jour les rappels du telephone ;
--   - sans compte, seulement les heures (title et info restent vides) : le
--     telephone met lui-meme le titre sur la notification.
-- ==========================================================================

alter table public.push_subs
  add column if not exists goal_hour  integer,
  add column if not exists last_goal  date,
  add column if not exists timer_end  timestamptz,
  add column if not exists timer_kind text,
  add column if not exists plan_on    boolean not null default false,
  add column if not exists plan_lead  integer not null default 0,
  add column if not exists plan_kinds text[] not null default '{prod,sport,task}',
  add column if not exists plan_last  timestamptz,
  add column if not exists fail_until timestamptz,
  add column if not exists test_at    timestamptz;
alter table public.push_subs alter column remind_hour drop not null;

alter table public.push_subs drop constraint if exists push_subs_goal_hour_chk;
alter table public.push_subs add constraint push_subs_goal_hour_chk
  check (goal_hour is null or goal_hour between 0 and 23);
alter table public.push_subs drop constraint if exists push_subs_timer_kind_chk;
alter table public.push_subs add constraint push_subs_timer_kind_chk
  check (timer_kind is null or timer_kind in ('focus', 'brk'));
alter table public.push_subs drop constraint if exists push_subs_plan_lead_chk;
alter table public.push_subs add constraint push_subs_plan_lead_chk
  check (plan_lead in (0, 5, 10, 15));

create table if not exists public.push_plan (
  id         bigint generated always as identity primary key,
  user_id    uuid references auth.users (id) on delete cascade,
  endpoint   text references public.push_subs (endpoint) on delete cascade,
  key        text not null check (char_length(key) between 1 and 80),
  at         timestamptz not null,
  ends       timestamptz,
  kind       text not null check (kind in ('prod', 'sport', 'task', 'school', 'other', 'day')),
  title      text check (char_length(title) <= 400),
  info       text check (char_length(info) <= 60),
  created_at timestamptz not null default now(),
  constraint push_plan_owner check ((user_id is null) <> (endpoint is null)),
  constraint push_plan_key unique nulls not distinct (user_id, endpoint, key)
);
create index if not exists push_plan_at_idx on public.push_plan (at);
create index if not exists push_plan_endpoint_idx on public.push_plan (endpoint);
alter table public.push_plan enable row level security;
revoke all on public.push_plan from anon, authenticated;

-- Abonnement et reglages de l'appareil, en un seul appel. Avec un compte,
-- l'appareil est rattache au compte ; sans compte (ou apres une
-- deconnexion), il ne l'est plus et ne recoit plus rien de ce compte.
create or replace function public.push_setup(
  p_endpoint text, p_p256dh text, p_auth text, p_tz text, p_lang text,
  p_last_active date, p_streak integer, p_hour integer, p_goal integer,
  p_plan boolean, p_lead integer, p_kinds text[]
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid   uuid := (select auth.uid());
  tz_   text := public.push_tz(p_tz);
  kinds text[] := (select coalesce(array_agg(distinct k), '{}') from unnest(p_kinds) k
                    where k in ('prod', 'sport', 'task', 'school', 'other'));
  lead_ integer := case when p_lead in (0, 5, 10, 15) then p_lead else 0 end;
  hour_ integer := case when p_hour between 0 and 23 then p_hour end;
  goal_ integer := case when p_goal between 0 and 23 then p_goal end;
begin
  insert into public.push_subs as s (endpoint, p256dh, auth, user_id, tz, lang, last_active, streak,
                                     remind_hour, goal_hour, last_goal, plan_on, plan_lead, plan_kinds, plan_last)
  values (p_endpoint, p_p256dh, p_auth, uid, tz_,
          case when p_lang = 'en' then 'en' else 'fr' end, p_last_active,
          least(greatest(coalesce(p_streak, 0), 0), 100000), hour_, goal_,
          case when goal_ <= extract(hour from now() at time zone tz_)
               then (now() at time zone tz_)::date end,
          coalesce(p_plan, false), lead_, kinds, now())
  on conflict (endpoint) do update set
    p256dh = excluded.p256dh, auth = excluded.auth, user_id = excluded.user_id,
    tz = excluded.tz, lang = excluded.lang,
    last_active = greatest(s.last_active, excluded.last_active), streak = excluded.streak,
    -- programme du matin ajoute dans la journee : a partir de demain
    last_goal = case when excluded.goal_hour is distinct from s.goal_hour
                     then excluded.last_goal else s.last_goal end,
    remind_hour = excluded.remind_hour, goal_hour = excluded.goal_hour,
    -- rappels du planning allumes : rien de ce qui est deja passe
    plan_last = case when excluded.plan_on and not s.plan_on then now() else s.plan_last end,
    plan_on = excluded.plan_on, plan_lead = excluded.plan_lead, plan_kinds = excluded.plan_kinds,
    fails = 0, fail_until = null, updated_at = now();
end
$$;

-- Ancien appel (pages ouvertes avant la v1.8.0) : heure du soir facultative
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
          case when p_hour between 0 and 23 then p_hour end,
          p_last_active, least(greatest(coalesce(p_streak, 0), 0), 100000), now())
  on conflict (endpoint) do update set
    p256dh = excluded.p256dh, auth = excluded.auth,
    user_id = coalesce((select auth.uid()), s.user_id), tz = excluded.tz, lang = excluded.lang,
    remind_hour = excluded.remind_hour,
    last_active = greatest(s.last_active, excluded.last_active),
    streak = excluded.streak, fails = 0, fail_until = null, updated_at = now();
end
$$;

-- Minuteur Pomodoro demarre (p_end = fin prevue) ou arrete (p_end = null)
create or replace function public.push_timer(p_endpoint text, p_end timestamptz, p_kind text)
returns void
language sql security definer set search_path = '' as $$
  update public.push_subs set
    timer_end  = case when p_end between now() and now() + interval '5 hours'
                       and p_kind in ('focus', 'brk') then p_end end,
    timer_kind = case when p_end between now() and now() + interval '5 hours'
                       and p_kind in ('focus', 'brk') then p_kind end
  where endpoint = p_endpoint;
$$;

-- Bouton « Envoyer un test » : une vraie notification dans la minute
create or replace function public.push_test(p_endpoint text) returns boolean
language sql security definer set search_path = '' as $$
  with u as (update public.push_subs set test_at = now(), fail_until = null
              where endpoint = p_endpoint returning 1)
  select exists (select 1 from u);
$$;

-- Ce qu'il y a a faire dans les 14 jours : la liste envoyee remplace la
-- precedente. p_events = [{ k: cle, a: debut, e: fin (secondes), t: type,
-- n: titre, i: salle }]. Reponse : nombre d'elements gardes, ou « off » si
-- aucun appareil ne veut de ces rappels (rien n'est garde).
create or replace function public.push_plan_set(p_endpoint text, p_events jsonb)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid    uuid := (select auth.uid());
  own_ep text := case when uid is null then p_endpoint end;
  wanted boolean;
  n      integer;
begin
  if jsonb_typeof(p_events) is distinct from 'array' or jsonb_array_length(p_events) > 500 then
    raise exception 'bad_events' using errcode = '22023';
  end if;
  if uid is null then
    update public.push_subs set user_id = null where endpoint = p_endpoint and user_id is not null;
    select exists (select 1 from public.push_subs s where s.endpoint = p_endpoint and s.plan_on)
      into wanted;
  else
    update public.push_subs set user_id = uid
     where endpoint = p_endpoint and user_id is distinct from uid;
    -- liste envoyee avant la connexion par cet appareil : celle du compte la remplace
    delete from public.push_plan where endpoint = p_endpoint;
    select exists (select 1 from public.push_subs s
                    where s.user_id = uid and (s.plan_on or s.goal_hour is not null))
      into wanted;
  end if;

  with ev as (
    select distinct on (x.k) x.k, to_timestamp(x.a) as at,
           case when x.e > x.a then to_timestamp(x.e) end as ends, x.t,
           case when uid is not null then left(x.n, 400) end as n,
           case when uid is not null then left(x.i, 60) end as i
      from jsonb_to_recordset(p_events) as x(k text, a bigint, e bigint, t text, n text, i text)
     where wanted and char_length(x.k) between 1 and 80
       and x.t in ('prod', 'sport', 'task', 'school', 'other', 'day')
       and to_timestamp(x.a) between now() - interval '1 day' and now() + interval '16 days'
     order by x.k
  ), gone as (
    delete from public.push_plan p
     where p.user_id is not distinct from uid and p.endpoint is not distinct from own_ep
       and not exists (select 1 from ev where ev.k = p.key)
  ), up as (
    insert into public.push_plan as p (user_id, endpoint, key, at, ends, kind, title, info)
    select uid, own_ep, ev.k, ev.at, ev.ends, ev.t, ev.n, ev.i from ev
    on conflict on constraint push_plan_key do update set
      created_at = case when p.at is distinct from excluded.at then now() else p.created_at end,
      at = excluded.at, ends = excluded.ends, kind = excluded.kind,
      title = excluded.title, info = excluded.info
    where (p.at, p.ends, p.kind, p.title, p.info) is distinct from
          (excluded.at, excluded.ends, excluded.kind, excluded.title, excluded.info)
  )
  select count(*) from ev into n;
  return case when wanted then n::text else 'off' end;
end
$$;

-- Qui doit recevoir quoi MAINTENANT (lecture seule) :
--  'plan'        : un creneau ou une tache du planning commence (10 min de
--                  retard au plus ; jamais un element ajoute apres coup)
--  'voeu'        : programme du matin, a goal_hour (heure de l'appareil)
--  'focus'/'brk' : le minuteur Pomodoro de l'appareil vient de finir
--  'serie'       : a remind_hour, rien fait aujourd'hui, serie en cours
--  'bilan'       : le dimanche a 19 h
--  'test'        : bouton « Envoyer un test »
create or replace function public.push_due_list()
returns table (endpoint text, kind text, local_day date, key text, at timestamptz,
               ends timestamptz, type text, title text, info text)
language sql stable security definer set search_path = '' as $$
  with s as (
    select p.*, (now() at time zone p.tz) as lt
      from public.push_subs p
     where p.fail_until is null or p.fail_until <= now()
  )
  select s.endpoint, 'serie', s.lt::date, null::text, null::timestamptz,
         null::timestamptz, null::text, null::text, null::text
    from s
   where extract(hour from s.lt) = s.remind_hour
     and s.streak > 0
     and s.last_active < s.lt::date
     and s.last_active >= s.lt::date - 2
     and (s.last_sent is null or s.last_sent < s.lt::date)
  union all
  select s.endpoint, 'bilan', s.lt::date, null, null, null, null, null, null
    from s
   where s.remind_hour is not null
     and extract(isodow from s.lt) = 7 and extract(hour from s.lt) = 19
     and (s.last_bilan is null or s.last_bilan < s.lt::date)
  union all
  select s.endpoint, 'voeu', s.lt::date, null, null, null, null, d.title, null
    from s left join public.push_plan d
      on d.user_id = s.user_id and d.key = 'd|' || to_char(s.lt, 'YYYY-MM-DD')
   where extract(hour from s.lt) = s.goal_hour
     and (s.last_goal is null or s.last_goal < s.lt::date)
  union all
  select s.endpoint, s.timer_kind, s.lt::date, null, null, null, null, null, null
    from s
   where s.timer_kind is not null
     and s.timer_end <= now() and s.timer_end > now() - interval '10 minutes'
  union all
  select s.endpoint, 'test', s.lt::date, null, null, null, null, null, null
    from s
   where s.test_at > now() - interval '10 minutes'
  union all
  select s.endpoint, 'plan', s.lt::date, e.key, e.at, e.ends, e.kind, e.title, e.info
    from s join public.push_plan e on (e.user_id = s.user_id or e.endpoint = s.endpoint)
   where s.plan_on and e.kind = any (s.plan_kinds)
     and e.at > now() - interval '10 minutes' and e.at <= now() + interval '15 minutes'
     and e.at - make_interval(mins => s.plan_lead) <= now()
     and e.at - make_interval(mins => s.plan_lead) >
         greatest(e.created_at, coalesce(s.plan_last, '-infinity'::timestamptz))
     and coalesce(e.ends, 'infinity'::timestamptz) > now();
$$;

-- Verification rapide faite par pg_cron : la fonction serveur n'est appelee
-- que s'il y a vraiment quelque chose a envoyer.
create or replace function public.push_has_due() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.push_due_list());
$$;

-- Prend les envois a faire et les note tout de suite comme faits : deux
-- appels qui se chevauchent n'envoient jamais deux fois la meme chose.
drop function if exists public.push_due();
create function public.push_due()
returns table (endpoint text, p256dh text, auth text, lang text, streak integer, fails integer,
               kind text, local_day date, key text, at timestamptz, ends timestamptz, type text,
               title text, info text)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if not pg_try_advisory_xact_lock(731800) then return; end if;
  return query
  with d as materialized (
    select * from public.push_due_list()
  ), c as (
    select d.endpoint, max(d.local_day) as day,
           bool_or(d.kind = 'serie') as serie, bool_or(d.kind = 'bilan') as bilan,
           bool_or(d.kind = 'voeu') as voeu, bool_or(d.kind = 'plan') as plan,
           bool_or(d.kind in ('focus', 'brk')) as minuteur, bool_or(d.kind = 'test') as essai
      from d group by d.endpoint
  ), m as (
    update public.push_subs s set
      last_sent  = case when c.serie then c.day else s.last_sent end,
      last_bilan = case when c.bilan then c.day else s.last_bilan end,
      last_goal  = case when c.voeu then c.day else s.last_goal end,
      plan_last  = case when c.plan then now() else s.plan_last end,
      timer_end  = case when c.minuteur then null else s.timer_end end,
      timer_kind = case when c.minuteur then null else s.timer_kind end,
      test_at    = case when c.essai then null else s.test_at end
    from c where s.endpoint = c.endpoint
    returning s.endpoint, s.p256dh, s.auth, s.lang, s.streak, s.fails
  )
  select d.endpoint, m.p256dh, m.auth, m.lang, m.streak, m.fails, d.kind, d.local_day, d.key,
         d.at, d.ends, d.type, d.title, d.info
    from d join m on m.endpoint = d.endpoint;
end
$$;

-- Resultat d'un envoi. Echec passager : on attend de plus en plus longtemps
-- (6 h au plus) et les rappels a heure fixe du jour seront retentes.
create or replace function public.push_result(p_endpoint text, p_kind text, p_ok boolean)
returns void
language sql security definer set search_path = '' as $$
  update public.push_subs set
    fails = case when p_ok then 0 else fails + 1 end,
    fail_until = case when p_ok then null
                      else now() + make_interval(mins => least(power(2, least(fails, 9))::integer, 360)) end,
    last_sent  = case when not p_ok and p_kind = 'serie' then null else last_sent end,
    last_bilan = case when not p_ok and p_kind = 'bilan' then null else last_bilan end,
    last_goal  = case when not p_ok and p_kind = 'voeu' then null else last_goal end
  where endpoint = p_endpoint;
$$;

revoke all on function public.push_setup(text, text, text, text, text, date, integer, integer, integer, boolean, integer, text[]) from public;
revoke all on function public.push_timer(text, timestamptz, text) from public;
revoke all on function public.push_test(text) from public;
revoke all on function public.push_plan_set(text, jsonb) from public;
revoke all on function public.push_due_list() from public, anon, authenticated;
revoke all on function public.push_has_due() from public, anon, authenticated;
revoke all on function public.push_due() from public, anon, authenticated;
revoke all on function public.push_result(text, text, boolean) from public, anon, authenticated;
grant execute on function public.push_setup(text, text, text, text, text, date, integer, integer, integer, boolean, integer, text[]) to anon, authenticated;
grant execute on function public.push_timer(text, timestamptz, text) to anon, authenticated;
grant execute on function public.push_test(text) to anon, authenticated;
grant execute on function public.push_plan_set(text, jsonb) to anon, authenticated;
grant execute on function public.push_due_list() to service_role;
grant execute on function public.push_has_due() to service_role;
grant execute on function public.push_due() to service_role;
grant execute on function public.push_result(text, text, boolean) to service_role;

-- push-rappels efface l'abonnement que le service de notifications ne connait
-- plus (reponse 404 ou 410). C'est son seul droit sur cette table : ni lire
-- les cles d'un appareil, ni modifier un abonnement.
grant select (endpoint), delete on public.push_subs to service_role;
