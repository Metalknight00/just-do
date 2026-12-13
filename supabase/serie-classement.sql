-- ==========================================================================
-- Just do - Classement : passage a la serie unique (v1.4, 2026-12-13)
-- A lancer en un seul bloc dans le SQL Editor (apres classement-owner.sql).
-- Remplace seulement la fonction lb_guard : jusqu'au 15/01/2027, le saut de
-- serie du passage a la v1.4 ne marque personne comme douteux. Ensuite,
-- les regles d'avant reviennent toutes seules.
-- ==========================================================================

create or replace function public.lb_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  ref_points integer;
  ref_streak integer;
  ref_at     timestamptz;
  days       numeric;
  owner_id   uuid;
  acc_pseudo text;
  -- v1.4 : la serie devient unique (une action par jour + jokers) et
  -- reprend le compteur de jours affiche jusque-la. Pendant cette periode
  -- de passage, un saut de serie (et le multiplicateur qui va avec) ne
  -- marque personne comme douteux.
  grace      boolean := now() < timestamptz '2027-01-15';
begin
  -- le nom affiche est TOUJOURS le pseudo du compte (table profiles)
  select left(btrim(p.pseudo), 24) into acc_pseudo
    from public.profiles p where p.id = new.user_id;
  if acc_pseudo is null or char_length(acc_pseudo) < 2 then
    raise exception 'no_pseudo' using errcode = '23514';
  end if;
  new.pseudo := acc_pseudo;

  select o.user_id into owner_id from public.lb_owners o
    where lower(o.pseudo) = lower(new.pseudo) limit 1;
  if owner_id is not null and owner_id <> new.user_id then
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
    if ((new.points - ref_points) > 1500 * days
          and not (grace and new.points <= ref_points * 2 + 1500 * days))
       or (not grace and new.streak > ref_streak + ceil(days) + 1) then
      new.flagged := true;
    end if;
  end if;
  return new;
end
$$;
