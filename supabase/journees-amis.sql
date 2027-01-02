-- =====================================================================
-- Just do : les journees reussies, entre amis (amis.js)
--
-- En plus des jours ou chacun a fait quelque chose (amis-semaine.sql), les
-- amis voient lesquels etaient des journees reussies : les taches
-- importantes du jour sont faites. Un oui / non par jour, pour la semaine en
-- cours seulement : ni le nom des taches, ni leur nombre.
-- Chacun peut dire non, pour tout son compte : ce qui etait garde est efface
-- aussitot, et le serveur ne note plus rien.
--
-- Ajout seulement : deux colonnes, une table, deux fonctions. fr_week n'est
-- pas modifiee : une ancienne version du site continue de marcher.
-- A executer apres amis-semaine.sql. Peut etre relance sans risque.
-- =====================================================================

-- wins : comme days, un bit par jour (lundi 1 ... dimanche 64).
-- wins_week : la semaine de ces jours-la. Un appareil reste sur une ancienne
-- version peut ouvrir la semaine suivante sans connaitre wins : les etoiles de
-- la semaine d'avant ne doivent pas passer dans la nouvelle.
alter table public.lb_friend_weeks
  add column if not exists wins smallint not null default 0 check (wins between 0 and 127),
  add column if not exists wins_week date;

-- « Mes amis voient mes journees reussies » : une ligne = non.
create table if not exists public.lb_wins_off (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.lb_wins_off enable row level security;
revoke all on table public.lb_wins_off from anon, authenticated;

-- Comme fr_week, avec les journees reussies en plus.
-- p_wins : les miennes, un bit par jour (vide : rien a dire). La derniere
-- reponse remplace la precedente : une tache decochee retire l'etoile.
-- wins, dans la reponse : vide pour quelqu'un qui ne les montre pas.
create or replace function public.fr_week_wins(p_start date, p_days integer, p_wins integer default null)
returns table (user_id uuid, pseudo text, is_me boolean, since timestamptz,
               seen_at timestamptz, streak integer, week_start date, days integer, wins integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_logged_in'; end if;
  if p_wins is not null and not exists (select 1 from public.lb_wins_off o where o.user_id = me) then
    -- mes jours d'abord (memes regles, memes refus) : pas d'etoile sans jour fait
    perform 1 from public.fr_week(p_start, p_days);
    update public.lb_friend_weeks w
       set wins = (p_wins & w.days)::smallint, wins_week = p_start
     where w.user_id = me and w.week_start = p_start
       and (w.wins_week is distinct from p_start or w.wins <> (p_wins & w.days));
  end if;
  return query
    select f.user_id, f.pseudo, f.is_me, f.since, f.seen_at, f.streak, f.week_start, f.days,
           case when exists (select 1 from public.lb_wins_off o where o.user_id = f.user_id) then null
                when w.wins_week = w.week_start then w.wins & w.days
                else 0 end
      from public.fr_week(p_start, p_days) f
      left join public.lb_friend_weeks w on w.user_id = f.user_id
     order by f.is_me desc, f.pseudo asc nulls last;
end;
$$;

-- Lit le reglage (p_on vide) ou le change. Reponse : oui / non.
create or replace function public.fr_wins_on(p_on boolean default null)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_logged_in'; end if;
  if p_on then
    delete from public.lb_wins_off where user_id = me;
  elsif not p_on then
    insert into public.lb_wins_off (user_id) values (me) on conflict do nothing;
    update public.lb_friend_weeks set wins = 0, wins_week = null where user_id = me;
  end if;
  return not exists (select 1 from public.lb_wins_off where user_id = me);
end;
$$;

revoke all on function public.fr_week_wins(date, integer, integer) from public, anon;
revoke all on function public.fr_wins_on(boolean) from public, anon;
grant execute on function public.fr_week_wins(date, integer, integer) to authenticated;
grant execute on function public.fr_wins_on(boolean) to authenticated;
