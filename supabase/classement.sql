-- ==========================================================================
-- Just do - Classement (classement.js)
-- Deja applique sur le projet Supabase du site (migration « classement »).
-- Tout le monde peut lire le classement (pseudo, rang, points, serie).
-- On n'y ecrit que par la fonction lb_post : elle prend l'id et le pseudo
-- du compte connecte elle-meme, rien a falsifier cote appli.
-- Pour ajouter un compte « Owner » (badge, voit les comptes douteux, peut
-- retirer une ligne) : insert into public.lb_owners (user_id) values ('<id>');
-- ==========================================================================

create table if not exists public.lb_owners (
  user_id  uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);

create table if not exists public.leaderboard (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  pseudo       text not null default '' check (char_length(pseudo) <= 40),
  rank_id      integer not null default 0 check (rank_id between 0 and 50),
  points       integer not null default 0 check (points between 0 and 100000000),
  streak       integer not null default 0 check (streak between 0 and 100000),
  doubts       integer not null default 0 check (doubts between 0 and 999),
  flagged      boolean not null default false,
  first_posted timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists leaderboard_points_idx
  on public.leaderboard (points desc, updated_at asc);

-- Ce qui reste apres un retrait du classement : sert a reperer un saut
-- de points ou de serie quand le compte revient.
create table if not exists public.leaderboard_last (
  user_id uuid primary key references auth.users (id) on delete cascade,
  points  integer not null default 0,
  streak  integer not null default 0,
  at      timestamptz not null default now()
);
-- Comptes deja marques douteux (ou retires par un Owner)
create table if not exists public.leaderboard_flags (
  user_id uuid primary key references auth.users (id) on delete cascade,
  at      timestamptz not null default now()
);

alter table public.lb_owners enable row level security;
alter table public.leaderboard enable row level security;
alter table public.leaderboard_last enable row level security;
alter table public.leaderboard_flags enable row level security;
revoke all on public.lb_owners, public.leaderboard, public.leaderboard_last,
  public.leaderboard_flags from anon, authenticated;

-- Lecture publique, colonne par colonne (doubts et flagged restent caches)
grant select (user_id) on public.lb_owners to anon, authenticated;
grant select (user_id, pseudo, rank_id, points, streak, updated_at)
  on public.leaderboard to anon, authenticated;
grant delete on public.leaderboard to authenticated;

drop policy if exists "owners : lecture" on public.lb_owners;
create policy "owners : lecture" on public.lb_owners
  for select to anon, authenticated using (true);
drop policy if exists "classement : lecture" on public.leaderboard;
create policy "classement : lecture" on public.leaderboard
  for select to anon, authenticated using (true);
-- Chacun peut retirer sa ligne ; un Owner peut retirer n'importe laquelle
drop policy if exists "classement : retrait" on public.leaderboard;
create policy "classement : retrait" on public.leaderboard
  for delete to authenticated using (
    user_id = (select auth.uid())
    or exists (select 1 from public.lb_owners o where o.user_id = (select auth.uid()))
  );

-- Avant chaque envoi : pseudo du compte, pseudo d'un Owner reserve,
-- et reperage des sauts de points ou de serie trop grands.
create or replace function public.lb_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ref_points integer;
  ref_streak integer;
  ref_at     timestamptz;
  days       numeric;
  acc_pseudo text;
begin
  -- le nom affiche est TOUJOURS le pseudo du compte (table profiles)
  select left(btrim(p.pseudo), 24) into acc_pseudo
    from public.profiles p where p.id = new.user_id;
  if acc_pseudo is null or char_length(acc_pseudo) < 2 then
    raise exception 'no_pseudo' using errcode = '23514';
  end if;
  new.pseudo := acc_pseudo;

  if exists (select 1 from public.lb_owners o
               join public.profiles p on p.id = o.user_id
              where o.user_id <> new.user_id
                and lower(btrim(p.pseudo)) = lower(acc_pseudo)) then
    raise exception 'pseudo_reserved' using errcode = '23505';
  end if;

  -- un simple changement de pseudo ne compte pas comme un nouvel envoi
  if tg_op = 'INSERT' or new.points <> old.points or new.streak <> old.streak
     or new.rank_id <> old.rank_id then
    new.updated_at := now();
  else
    new.updated_at := old.updated_at;
  end if;

  if tg_op = 'INSERT' then
    new.first_posted := now();
    new.flagged := new.doubts >= 3
      or exists (select 1 from public.leaderboard_flags f where f.user_id = new.user_id);
    select l.points, l.streak, l.at into ref_points, ref_streak, ref_at
      from public.leaderboard_last l where l.user_id = new.user_id;
  else
    new.first_posted := old.first_posted;
    new.flagged := old.flagged or new.doubts >= 3;
    ref_points := old.points;
    ref_streak := old.streak;
    ref_at := old.updated_at;
  end if;

  if ref_at is not null then
    days := greatest(extract(epoch from (now() - ref_at)) / 86400, 1);
    if (new.points - ref_points) > 1500 * days
       or new.streak > ref_streak + ceil(days) + 1 then
      new.flagged := true;
    end if;
  end if;
  return new;
end
$$;
drop trigger if exists lb_guard on public.leaderboard;
create trigger lb_guard before insert or update on public.leaderboard
  for each row execute function public.lb_guard();

-- Apres un retrait : on garde les derniers chiffres (et le marquage si la
-- ligne etait douteuse ou retiree par un Owner). Rien si le compte est en
-- train d'etre supprime.
create or replace function public.lb_on_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.profiles p where p.id = old.user_id) then
    begin
      insert into public.leaderboard_last as l (user_id, points, streak, at)
      values (old.user_id, old.points, old.streak, old.updated_at)
      on conflict (user_id) do update
        set points = excluded.points, streak = excluded.streak, at = excluded.at;
      if old.flagged or (select auth.uid()) is distinct from old.user_id then
        insert into public.leaderboard_flags (user_id) values (old.user_id)
        on conflict (user_id) do nothing;
      end if;
    exception when foreign_key_violation then
      null;
    end;
  end if;
  return null;
end
$$;
drop trigger if exists lb_on_delete on public.leaderboard;
create trigger lb_on_delete after delete on public.leaderboard
  for each row execute function public.lb_on_delete();

-- Pseudo du compte change : le classement suit (ou la ligne part si le
-- nouveau pseudo ne convient pas)
create or replace function public.lb_pseudo_sync() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.pseudo is distinct from old.pseudo then
    begin
      update public.leaderboard set pseudo = new.pseudo where user_id = new.id;
    exception when others then
      delete from public.leaderboard where user_id = new.id;
    end;
  end if;
  return null;
end
$$;
drop trigger if exists lb_pseudo_sync on public.profiles;
create trigger lb_pseudo_sync after update of pseudo on public.profiles
  for each row execute function public.lb_pseudo_sync();

-- Envoi (ou mise a jour) de sa ligne
create or replace function public.lb_post(
  p_rank integer, p_points integer, p_streak integer, p_doubts integer
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  insert into public.leaderboard as l (user_id, rank_id, points, streak, doubts)
  values (uid,
          least(greatest(coalesce(p_rank, 0), 0), 50),
          least(greatest(coalesce(p_points, 0), 0), 100000000),
          least(greatest(coalesce(p_streak, 0), 0), 100000),
          least(greatest(coalesce(p_doubts, 0), 0), 999))
  on conflict (user_id) do update set
    rank_id = excluded.rank_id, points = excluded.points,
    streak = excluded.streak, doubts = greatest(l.doubts, excluded.doubts);
end
$$;

-- Comptes douteux : seulement pour un Owner
create or replace function public.lb_flagged() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select l.user_id from public.leaderboard l
   where l.flagged
     and exists (select 1 from public.lb_owners o where o.user_id = (select auth.uid()));
$$;

revoke all on function public.lb_guard() from public, anon, authenticated;
revoke all on function public.lb_on_delete() from public, anon, authenticated;
revoke all on function public.lb_pseudo_sync() from public, anon, authenticated;
revoke all on function public.lb_post(integer, integer, integer, integer) from public, anon;
revoke all on function public.lb_flagged() from public, anon;
grant execute on function public.lb_post(integer, integer, integer, integer) to authenticated;
grant execute on function public.lb_flagged() to authenticated;

-- Supprimer son compte : enleve aussi tout ce qui concerne le classement
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  -- la copie dans le cloud, puis le classement, puis le compte (sessions
  -- et identites partent avec lui)
  delete from public.profiles where id = uid;
  delete from public.leaderboard where user_id = uid;
  delete from public.leaderboard_last where user_id = uid;
  delete from public.leaderboard_flags where user_id = uid;
  delete from public.lb_owners where user_id = uid;
  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
