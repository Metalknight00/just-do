-- =====================================================================
-- Just do : classement entre amis (classement.js, onglet « Amis »)
--
-- Chacun a un code ami de 8 caracteres. Donner son code (ou son lien
-- ...?ami=CODE), c'est accepter que la personne qui l'entre devienne ton
-- ami : vous voyez alors chacun le pseudo, le rang, les points et la serie
-- de l'autre. On peut retirer un ami et changer de code a tout moment.
-- Rien n'est public : les tables ne se lisent qu'a travers les fonctions
-- ci-dessous (RLS active sans politique, aucun droit direct).
-- Tout part avec le compte (cles etrangeres en cascade sur auth.users).
-- =====================================================================

create table if not exists public.lb_friend_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.lb_friends (
  a uuid not null references auth.users (id) on delete cascade,
  b uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);
create index if not exists lb_friends_b_idx on public.lb_friends (b);

create table if not exists public.lb_friend_stats (
  user_id uuid primary key references auth.users (id) on delete cascade,
  rank_id smallint not null default 0 check (rank_id between 0 and 50),
  points integer not null default 0 check (points between 0 and 100000000),
  streak integer not null default 0 check (streak between 0 and 100000),
  updated_at timestamptz not null default now()
);

alter table public.lb_friend_codes enable row level security;
alter table public.lb_friends enable row level security;
alter table public.lb_friend_stats enable row level security;
revoke all on table public.lb_friend_codes, public.lb_friends, public.lb_friend_stats
  from anon, authenticated;

-- ---------- Codes ----------
-- 32 signes sans I, O, 0 ni 1 (pas de confusion a la lecture)
create or replace function public.fr_make_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea := extensions.gen_random_bytes(8);
  c text := '';
begin
  for i in 0..7 loop
    c := c || substr(alphabet, (get_byte(b, i) % 32) + 1, 1);
  end loop;
  return c;
end;
$$;

create or replace function public.fr_set_code(p_uid uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c text;
begin
  for n in 1..8 loop
    c := public.fr_make_code();
    begin
      insert into public.lb_friend_codes (user_id, code) values (p_uid, c)
      on conflict (user_id) do update set code = excluded.code, created_at = now();
      return c;
    exception when unique_violation then
      null; -- code deja pris : on en tire un autre
    end;
  end loop;
  raise exception 'no_code';
end;
$$;

-- mon code (cree la premiere fois)
create or replace function public.fr_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  c text;
begin
  if uid is null then raise exception 'not_logged_in'; end if;
  select code into c from public.lb_friend_codes where user_id = uid;
  if c is null then c := public.fr_set_code(uid); end if;
  return c;
end;
$$;

-- nouveau code : l'ancien ne marche plus, les amis actuels restent
create or replace function public.fr_code_new()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_logged_in'; end if;
  return public.fr_set_code(uid);
end;
$$;

-- ---------- Amis ----------
create or replace function public.fr_add(p_code text)
returns json
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  other uuid;
  c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  ps text;
begin
  if uid is null then raise exception 'not_logged_in'; end if;
  select f.user_id into other from public.lb_friend_codes f where f.code = c;
  if other is null then raise exception 'code_unknown'; end if;
  if other = uid then raise exception 'own_code'; end if;
  if not exists (select 1 from public.lb_friends f
                 where f.a = least(uid, other) and f.b = greatest(uid, other)) then
    if (select count(*) from public.lb_friends f where f.a = uid or f.b = uid) >= 100
       or (select count(*) from public.lb_friends f where f.a = other or f.b = other) >= 100 then
      raise exception 'too_many';
    end if;
    insert into public.lb_friends (a, b) values (least(uid, other), greatest(uid, other))
    on conflict do nothing;
  end if;
  select p.pseudo into ps from public.profiles p where p.id = other;
  return json_build_object('user_id', other, 'pseudo', ps);
end;
$$;

create or replace function public.fr_remove(p_user uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_logged_in'; end if;
  delete from public.lb_friends f
  where f.a = least(uid, p_user) and f.b = greatest(uid, p_user);
end;
$$;

-- ---------- Scores vus par les amis ----------
-- Rien n'est garde pour quelqu'un qui n'utilise pas les amis.
create or replace function public.fr_post(p_rank integer, p_points integer, p_streak integer)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_logged_in'; end if;
  if not exists (select 1 from public.lb_friend_codes f where f.user_id = uid)
     and not exists (select 1 from public.lb_friends f where f.a = uid or f.b = uid) then
    return;
  end if;
  insert into public.lb_friend_stats (user_id, rank_id, points, streak, updated_at)
  values (uid,
          greatest(0, least(coalesce(p_rank, 0), 50)),
          greatest(0, least(coalesce(p_points, 0), 100000000)),
          greatest(0, least(coalesce(p_streak, 0), 100000)),
          now())
  on conflict (user_id) do update
    set rank_id = excluded.rank_id, points = excluded.points,
        streak = excluded.streak, updated_at = excluded.updated_at;
end;
$$;

-- moi + mes amis, du plus de points au moins
create or replace function public.fr_list()
returns table (user_id uuid, pseudo text, rank_id integer, points integer,
               streak integer, updated_at timestamptz, is_me boolean,
               since timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select auth.uid() as id),
  people as (
    select m.id as uid, true as is_me, null::timestamptz as since
    from me m where m.id is not null
    union all
    select case when f.a = m.id then f.b else f.a end, false, f.created_at
    from public.lb_friends f, me m
    where f.a = m.id or f.b = m.id
  )
  select p.uid, pr.pseudo, s.rank_id::integer, s.points, s.streak, s.updated_at,
         p.is_me, p.since
  from people p
  left join public.profiles pr on pr.id = p.uid
  left join public.lb_friend_stats s on s.user_id = p.uid
  order by coalesce(s.points, -1) desc, p.is_me desc, pr.pseudo asc nulls last;
$$;

-- ---------- Droits ----------
revoke all on function public.fr_make_code() from public, anon, authenticated;
revoke all on function public.fr_set_code(uuid) from public, anon, authenticated;
revoke all on function public.fr_code(), public.fr_code_new(), public.fr_add(text),
  public.fr_remove(uuid), public.fr_post(integer, integer, integer), public.fr_list()
  from public, anon;
grant execute on function public.fr_code(), public.fr_code_new(), public.fr_add(text),
  public.fr_remove(uuid), public.fr_post(integer, integer, integer), public.fr_list()
  to authenticated;
