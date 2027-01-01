-- =====================================================================
-- Just do : motiver ou feliciter un ami par une notification (motiver.js)
--
-- Un ami appuie sur « Motiver » : une ligne est notee ici, et la fonction
-- push-rappels envoie la notification dans la minute. Aucun texte libre :
-- seulement « go » (pas encore fait sa journee) ou « bravo » (deja faite),
-- et c'est le serveur qui choisit. Une fois par jour et par ami au plus,
-- jamais entre 22 h et 8 h (heure de la personne qui recoit), seulement entre
-- amis, et chacun peut tout refuser.
--
-- Ajoute deux tables et deux fonctions ; push_due_list et push_due
-- (rappels-planning.sql) sont reprises a l'identique, avec les amis en plus.
-- A executer apres schema.sql, rappels.sql, rappels-planning.sql, amis.sql et
-- amis-semaine.sql, et APRES le deploiement de la fonction push-rappels qui
-- connait « ami ». Peut etre relance sans risque. Si rappels-planning.sql est
-- relance un jour, relancer aussi ce fichier.
-- =====================================================================

create table if not exists public.lb_nudges (
  from_id    uuid not null references auth.users (id) on delete cascade,
  to_id      uuid not null references auth.users (id) on delete cascade,
  day        date not null,            -- le jour de la personne qui recoit
  kind       text not null check (kind in ('go', 'bravo')),
  created_at timestamptz not null default now(),
  sent_at    timestamptz,
  primary key (from_id, to_id, day)
);
create index if not exists lb_nudges_to_idx on public.lb_nudges (to_id) where sent_at is null;
alter table public.lb_nudges enable row level security;
revoke all on table public.lb_nudges from anon, authenticated;

-- « Mes amis peuvent me motiver » : une ligne = non. Vaut pour tout le compte.
create table if not exists public.lb_nudge_off (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.lb_nudge_off enable row level security;
revoke all on table public.lb_nudge_off from anon, authenticated;

-- Lit le reglage (p_on vide) ou le change. Reponse : oui / non.
create or replace function public.fr_nudge_on(p_on boolean default null)
returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_logged_in'; end if;
  if p_on then
    delete from public.lb_nudge_off where user_id = me;
  elsif not p_on then
    insert into public.lb_nudge_off (user_id) values (me) on conflict do nothing;
  end if;
  return not exists (select 1 from public.lb_nudge_off where user_id = me);
end
$$;

-- Motive (ou felicite) ces amis. Une ligne par ami :
--   sent    la notification part dans la minute (kind : go ou bravo)
--   already deja fait aujourd'hui
--   night   il est entre 22 h et 8 h chez lui
--   off     aucun appareil ne peut la recevoir, ou il n'en veut pas : on ne
--           dit pas lequel des deux
-- Quelqu'un qui n'est pas un ami : aucune ligne.
create or replace function public.fr_nudge(p_to uuid[])
returns table (user_id uuid, status text, kind text)
language plpgsql volatile security definer set search_path = '' as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  f  uuid;
  lt timestamp;
  k  text;
begin
  if me is null then raise exception 'not_logged_in'; end if;
  if coalesce(cardinality(p_to), 0) > 100 then raise exception 'too_many'; end if;
  delete from public.lb_nudges n where n.from_id = me and n.day < current_date - 7;
  for f in
    select distinct x.id from unnest(p_to) as x(id)
     where exists (select 1 from public.lb_friends a
                    where (a.a = me and a.b = x.id) or (a.b = me and a.a = x.id))
  loop
    lt := null;
    -- l'heure de son appareil le plus recent
    select now() at time zone s.tz into lt from public.push_subs s
     where s.user_id = f and (s.fail_until is null or s.fail_until <= now())
     order by s.updated_at desc limit 1;
    if lt is null or exists (select 1 from public.lb_nudge_off o where o.user_id = f) then
      return query select f, 'off'::text, null::text;
      continue;
    end if;
    if exists (select 1 from public.lb_nudges n where n.from_id = me and n.to_id = f and n.day = lt::date) then
      return query select f, 'already'::text, null::text;
      continue;
    end if;
    if extract(hour from lt) >= 22 or extract(hour from lt) < 8 then
      return query select f, 'night'::text, null::text;
      continue;
    end if;
    k := case when exists (
        select 1 from public.lb_friend_weeks w
         where w.user_id = f and w.week_start = lt::date - (extract(isodow from lt)::integer - 1)
           and (w.days::integer >> (extract(isodow from lt)::integer - 1)) & 1 = 1)
      or exists (select 1 from public.push_subs s where s.user_id = f and s.last_active = lt::date)
      then 'bravo' else 'go' end;
    insert into public.lb_nudges (from_id, to_id, day, kind) values (me, f, lt::date, k)
      on conflict do nothing;
    return query select f, case when found then 'sent' else 'already' end, k;
  end loop;
end
$$;

-- Comme dans rappels-planning.sql, avec en plus :
--  'ami'         : un ami motive ou felicite (key : qui, type : go ou bravo,
--                  title : son pseudo), 10 min de retard au plus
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
     and coalesce(e.ends, 'infinity'::timestamptz) > now()
  union all
  select s.endpoint, 'ami', s.lt::date, n.from_id::text, n.created_at, null, n.kind, left(p.pseudo, 40), null
    from s join public.lb_nudges n on n.to_id = s.user_id
           left join public.profiles p on p.id = n.from_id
   where n.sent_at is null and n.created_at > now() - interval '10 minutes';
$$;

create or replace function public.push_due()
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
  ), z as (
    update public.lb_nudges n set sent_at = now()
      from d join public.push_subs s on s.endpoint = d.endpoint
     where d.kind = 'ami' and n.to_id = s.user_id and n.from_id::text = d.key and n.sent_at is null
  )
  select d.endpoint, m.p256dh, m.auth, m.lang, m.streak, m.fails, d.kind, d.local_day, d.key,
         d.at, d.ends, d.type, d.title, d.info
    from d join m on m.endpoint = d.endpoint;
end
$$;

revoke all on function public.fr_nudge(uuid[]) from public, anon;
revoke all on function public.fr_nudge_on(boolean) from public, anon;
grant execute on function public.fr_nudge(uuid[]) to authenticated;
grant execute on function public.fr_nudge_on(boolean) to authenticated;
revoke all on function public.push_due_list() from public, anon, authenticated;
revoke all on function public.push_due() from public, anon, authenticated;
grant execute on function public.push_due_list() to service_role;
grant execute on function public.push_due() to service_role;
