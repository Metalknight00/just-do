-- =====================================================================
-- Just do : base de données du Compte Cloud (Supabase)
--
-- À exécuter une seule fois dans ton projet Supabase :
--   SQL Editor > New query > coller tout ce fichier > Run
-- Le script peut être relancé sans risque (il ne supprime aucune donnée).
--
-- Une ligne par compte : le pseudo et une copie de toutes les données
-- de l'appli (habitudes, Pomodoro, planning...), que compte.js lit,
-- fusionne avec l'appareil puis renvoie.
-- =====================================================================

-- 1. La table des profils
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  pseudo      text not null default ''
              check (char_length(pseudo) <= 40),
  -- 2 Mo maximum par compte : largement assez pour des années de suivi,
  -- et personne ne peut remplir la base gratuite (500 Mo).
  app_data    jsonb not null default '{}'::jsonb
              check (octet_length(app_data::text) <= 2000000),
  is_premium  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 2. Date de dernière modification tenue à jour automatiquement
create or replace function public.profiles_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch
  before update on public.profiles
  for each row execute function public.profiles_touch();

-- 3. Sécurité (Row Level Security) : chaque compte ne peut lire, créer
--    et modifier QUE sa propre ligne. Sans compte connecté : rien.
alter table public.profiles enable row level security;

drop policy if exists "profil : lecture" on public.profiles;
create policy "profil : lecture" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profil : création" on public.profiles;
create policy "profil : création" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profil : modification" on public.profiles;
create policy "profil : modification" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 4. Droits sur les colonnes : un compte peut écrire son pseudo et ses
--    données, mais pas se donner lui-même le statut Premium.
--    (Donnés explicitement : ça marche même si l'option "exposer
--    automatiquement les nouvelles tables" est décochée dans le projet.)
revoke all on public.profiles from anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant insert (id, email, pseudo, app_data) on public.profiles to authenticated;
grant update (id, email, pseudo, app_data) on public.profiles to authenticated;

-- 5. Supprimer son compte depuis l'appli (Compte > Supprimer mon compte).
--    Aucun parametre : la fonction ne peut supprimer QUE le compte
--    connecte (auth.uid()). La copie dans le cloud part avec lui ; les
--    donnees enregistrees sur l'appareil ne sont pas touchees.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  delete from public.profiles where id = uid;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
