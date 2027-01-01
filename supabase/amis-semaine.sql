-- =====================================================================
-- Just do : la semaine entre amis (amis.js)
--
-- Un objectif commun chaque semaine : les jours ou chacun a fait au moins
-- une action s'additionnent. Pour une personne qui utilise les amis, on
-- garde UNE ligne : la semaine en cours et ses 7 jours (oui / non). Ni ce
-- qui a ete fait, ni a quelle heure, ni les semaines d'avant.
--
-- Ajout seulement : une table et une fonction. Rien de ce qui existe n'est
-- modifie ; une ancienne version du site continue de marcher.
-- A executer apres schema.sql et amis.sql. Peut etre relance sans risque.
-- Tout part avec le compte (cle etrangere en cascade sur auth.users).
-- =====================================================================

create table if not exists public.lb_friend_weeks (
  user_id uuid primary key references auth.users (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  -- un bit par jour : lundi 1, mardi 2, mercredi 4 ... dimanche 64
  days smallint not null default 0 check (days between 0 and 127),
  updated_at timestamptz not null default now()
);
alter table public.lb_friend_weeks enable row level security;
revoke all on table public.lb_friend_weeks from anon, authenticated;

-- Donne mes jours de la semaine, et renvoie ceux de mes amis (et les miens).
-- p_start : le lundi de ma semaine ; p_days : mes jours, un bit par jour.
-- Deux appareils du meme compte s'additionnent : un telephone pas encore a
-- jour n'efface pas un jour note sur l'ordinateur.
create or replace function public.fr_week(p_start date, p_days integer)
returns table (user_id uuid, pseudo text, is_me boolean, since timestamptz,
               seen_at timestamptz, streak integer, week_start date, days integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  me uuid := auth.uid();
  n integer;
begin
  if me is null then raise exception 'not_logged_in'; end if;
  -- la semaine en cours, a un jour pres (fuseaux horaires)
  if p_start is null or extract(isodow from p_start) <> 1
     or p_start < current_date - 7 or p_start > current_date + 1 then
    raise exception 'bad_week';
  end if;
  -- rien n'est garde pour quelqu'un qui n'utilise pas les amis
  if exists (select 1 from public.lb_friend_codes f where f.user_id = me)
     or exists (select 1 from public.lb_friends f where f.a = me or f.b = me) then
    -- jamais un jour qui n'est pas encore la
    n := coalesce(p_days, 0) & ((1 << (least(6, current_date + 1 - p_start) + 1)) - 1);
    insert into public.lb_friend_weeks as w (user_id, week_start, days)
    values (me, p_start, n)
    on conflict (user_id) do update
      set days = case when w.week_start = excluded.week_start
                   then w.days | excluded.days else excluded.days end,
          week_start = excluded.week_start,
          updated_at = now()
      where w.week_start <= excluded.week_start;
  end if;
  return query
    select p.uid, pr.pseudo, p.mine, p.since, greatest(s.updated_at, w.updated_at),
           s.streak, w.week_start, w.days::integer
    from (
      select me as uid, true as mine, null::timestamptz as since
      union all
      select case when f.a = me then f.b else f.a end, false, f.created_at
      from public.lb_friends f where f.a = me or f.b = me
    ) p
    left join public.profiles pr on pr.id = p.uid
    left join public.lb_friend_stats s on s.user_id = p.uid
    left join public.lb_friend_weeks w on w.user_id = p.uid
    order by p.mine desc, pr.pseudo asc nulls last;
end;
$$;

revoke all on function public.fr_week(date, integer) from public, anon;
grant execute on function public.fr_week(date, integer) to authenticated;
