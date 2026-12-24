-- =====================================================================
-- Just do : synchro des cartes de révision (cartes-synchro.js)
--
-- Appliqué sur la base en ligne le 24 décembre 2026 (migration « cartes »),
-- après des essais sur un PostgreSQL local de la même version :
-- t_cartes_sql.py, t_cartes_hasard.py, t_cartes_synchro.py.
--
-- Ajoute 3 tables et 1 fonction, sans rien modifier d'existant. Le script
-- peut être relancé sans risque (il ne supprime aucune donnée).
--
-- Même protection que pour les amis : personne ne lit ces tables en direct
-- (RLS active sans politique, aucun droit). Une seule porte, fc_synchro, qui
-- ne connaît que le compte connecté. Compte supprimé : tout part avec lui.
--
-- Toutes les dates sont en millisecondes, comme dans l'app.
-- =====================================================================

-- ---------- Une ligne par compte ----------
create table if not exists public.fc_comptes (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  rev       bigint not null default 0,     -- numéro du dernier changement
  octets    bigint not null default 0,     -- place prise par ses cartes
  opts      jsonb  not null default '{}'::jsonb check (octet_length(opts::text) <= 500),
  opts_ts   bigint not null default 0,
  -- jours de série gagnés avec des cartes
  jours     date[] not null default '{}'::date[] check (cardinality(jours) <= 20000),
  perso_rev bigint not null default 0      -- dernier changement de opts ou de jours
);

-- ---------- Les paquets ----------
create table if not exists public.fc_paquets (
  user_id uuid   not null references auth.users (id) on delete cascade,
  id      text   not null check (id ~ '^[a-z]_[a-z0-9]{6,40}$'),
  rev     bigint not null,
  ts      bigint not null,                 -- date du nom, de la matière, du chapitre
  del     bigint not null default 0,       -- supprimé le... (0 : non)
  cr      bigint not null default 0,
  name    text   not null check (char_length(name) between 1 and 80),
  subj    text   not null default '' check (char_length(subj) <= 60),
  chap    text   not null default '' check (char_length(chap) <= 60),
  tx      bigint not null default 0,       -- date du lien avec un contrôle
  ex      text   not null default '' check (ex ~ '^(ex_\w{1,40})?$'),
  primary key (user_id, id)
);
create index if not exists fc_paquets_rev_idx on public.fc_paquets (user_id, rev);

-- ---------- Les cartes ----------
create table if not exists public.fc_cartes (
  user_id uuid     not null references auth.users (id) on delete cascade,
  id      text     not null check (id ~ '^[a-z]_[a-z0-9]{6,40}$'),
  rev     bigint   not null,
  -- son texte, et la date de ce texte
  ts      bigint   not null,
  del     bigint   not null default 0,
  cr      bigint   not null default 0,
  k       text     not null check (k ~ '^[a-z]_[a-z0-9]{6,40}$'),
  n       integer  not null default 0,
  q       text     not null check (char_length(q) between 1 and 2000),
  a       text     not null check (char_length(a) between 1 and 10000),
  -- ce que la personne en a retenu (FSRS), et la date de cet état
  tm      bigint   not null default 0,
  st      smallint not null default 0 check (st between 0 and 3),
  step    smallint not null default 0 check (step between 0 and 1),
  s       float8   not null default 0,
  d       float8   not null default 0,
  due     bigint   not null default 0,
  last    bigint   not null default 0,
  reps    integer  not null default 0,
  laps    integer  not null default 0,
  -- toutes ses réponses (30 octets chacune) : { "instant en base 36":
  -- "note temps jours attente drapeaux" } ; « -instant » : 1 = annulée
  h       jsonb    not null default '{}'::jsonb check (jsonb_typeof(h) = 'object'),
  primary key (user_id, id)
);
create index if not exists fc_cartes_rev_idx on public.fc_cartes (user_id, rev);

alter table public.fc_comptes enable row level security;
alter table public.fc_paquets enable row level security;
alter table public.fc_cartes  enable row level security;
revoke all on table public.fc_comptes, public.fc_paquets, public.fc_cartes
  from anon, authenticated;

-- ---------- La synchro, en une seule demande ----------
-- L'appareil dit où il en était (depuis) et ce qu'il a changé. Il reçoit ce
-- que les autres ont changé depuis. Tout est enregistré, ou rien : une
-- coupure ne laisse pas d'envoi à moitié fait, et le même envoi reçu deux
-- fois ne change rien la seconde fois.
-- À égalité de dates, la version du serveur gagne (l'appareil fait pareil).
create or replace function public.fc_synchro(p jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
set extra_float_digits = 1                 -- les nombres reviennent à la décimale près
as $$
declare
  limite constant bigint  := 10000000;     -- 10 Mo de cartes par compte
  limite_tous constant bigint := 300000000;  -- et 300 Mo pour tous : la base en a 500
  max_paquets constant integer := 2000;
  uid    uuid   := auth.uid();
  ici    bigint := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
  depuis bigint := coalesce((p ->> 'depuis')::bigint, 0);
  ots    bigint := coalesce((p -> 'opts' ->> 'ts')::bigint, 0);
  moi    public.fc_comptes%rowtype;
  borne  bigint;
  neuf   bigint;
  ids    text[];
  avant  bigint;
  apres  bigint;
  nj     date[];
  nb     integer;
  bouge  boolean := false;
  perso  boolean;
  res    jsonb;
begin
  if uid is null then raise exception 'not_logged_in'; end if;
  if coalesce((p ->> 'v')::integer, 0) <> 1 then raise exception 'version'; end if;
  -- les cartes d'un compte ne partent jamais dans un autre
  if (p ->> 'pour')::uuid is distinct from uid then raise exception 'autre_compte'; end if;
  -- appareil mal réglé de plus de 10 minutes : on ne mélange rien
  if abs(coalesce((p ->> 'heure')::bigint, 0) - ici) > 600000 then
    return jsonb_build_object('horloge', ici);
  end if;

  -- un appareil à la fois pour un même compte
  insert into public.fc_comptes (user_id) values (uid) on conflict (user_id) do nothing;
  select * into moi from public.fc_comptes t where t.user_id = uid for update;
  -- l'appareil en sait plus que le serveur (base restaurée) : il renvoie tout
  if depuis > moi.rev then return jsonb_build_object('recommence', true); end if;

  -- 1. Ce que les autres appareils ont changé : 1 000 lignes ou 1 Mo à la fois,
  --    jamais une partie seulement d'un même envoi
  select max(w.rev) into borne from (
    select z.rev, row_number() over o as rang, sum(z.poids) over o as total from (
      select y.rev, y.id, y.poids from (
        (select t.rev, t.id, 300 as poids
           from public.fc_paquets t where t.user_id = uid and t.rev > depuis
           order by t.rev limit 1000)
        union all
        (select t.rev, t.id, 300 + octet_length(t.q) + octet_length(t.a) + octet_length(t.h::text)
           from public.fc_cartes t where t.user_id = uid and t.rev > depuis
           order by t.rev limit 1000)
      ) y order by y.rev limit 1000
    ) z window o as (order by z.rev, z.id)
  ) w where w.rang = 1 or w.total <= 1000000;
  borne := coalesce(borne, moi.rev);
  res := jsonb_build_object(
    'heure', ici,
    'paquets', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' - 'rev'), '[]'::jsonb)
                from public.fc_paquets t
                where t.user_id = uid and t.rev > depuis and t.rev <= borne),
    'cartes',  (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' - 'rev'), '[]'::jsonb)
                from public.fc_cartes t
                where t.user_id = uid and t.rev > depuis and t.rev <= borne));
  -- avec le premier morceau : au suivant, « depuis » les aurait déjà dépassés
  if moi.perso_rev > depuis then
    res := res || jsonb_build_object('opts', moi.opts || jsonb_build_object('ts', moi.opts_ts),
                                     'jours', to_jsonb(moi.jours));
  end if;
  if exists (select 1 from public.fc_paquets t where t.user_id = uid and t.rev > borne)
     or exists (select 1 from public.fc_cartes t where t.user_id = uid and t.rev > borne) then
    -- il en reste : l'appareil reçoit tout avant d'envoyer
    return res || jsonb_build_object('rev', borne, 'suite', true);
  end if;

  -- 2. Ce que cet appareil a changé : pour chaque partie, la plus récente gagne
  neuf := moi.rev + 1;
  ids := array(select x ->> 'id'
               from jsonb_array_elements(coalesce(p -> 'cartes', '[]'::jsonb)) x);
  select coalesce(sum(200 + octet_length(t.q) + octet_length(t.a) + octet_length(t.h::text)), 0)
    into avant from public.fc_cartes t where t.user_id = uid and t.id = any (ids);

  insert into public.fc_paquets as t (user_id, id, rev, ts, del, cr, name, subj, chap, tx, ex)
  select uid, x.id, neuf, x.ts, x.del, x.cr, x.name, x.subj, x.chap, x.tx, x.ex
  from jsonb_to_recordset(coalesce(p -> 'paquets', '[]'::jsonb)) as x
    (id text, ts bigint, del bigint, cr bigint, name text, subj text, chap text,
     tx bigint, ex text)
  on conflict (user_id, id) do update set
    rev  = excluded.rev,
    ts   = greatest(t.ts, excluded.ts),
    del  = case when excluded.ts > t.ts then excluded.del  else t.del  end,
    name = case when excluded.ts > t.ts then excluded.name else t.name end,
    subj = case when excluded.ts > t.ts then excluded.subj else t.subj end,
    chap = case when excluded.ts > t.ts then excluded.chap else t.chap end,
    tx   = greatest(t.tx, excluded.tx),
    ex   = case when excluded.tx > t.tx then excluded.ex   else t.ex   end
  where excluded.ts > t.ts or excluded.tx > t.tx;
  get diagnostics nb = row_count;
  if nb > 0 then
    bouge := true;
    if (select count(*) from public.fc_paquets t where t.user_id = uid) > max_paquets then
      raise exception 'plein';
    end if;
  end if;

  -- les réponses s'ajoutent, elles ne se remplacent jamais
  insert into public.fc_cartes as t (user_id, id, rev, ts, del, cr, k, n, q, a,
                                     tm, st, step, s, d, due, last, reps, laps, h)
  select uid, x.id, neuf, x.ts, x.del, x.cr, x.k, x.n, x.q, x.a,
         x.tm, x.st, x.step, x.s, x.d, x.due, x.last, x.reps, x.laps, x.h
  from jsonb_to_recordset(coalesce(p -> 'cartes', '[]'::jsonb)) as x
    (id text, ts bigint, del bigint, cr bigint, k text, n integer, q text, a text,
     tm bigint, st smallint, step smallint, s float8, d float8, due bigint, last bigint,
     reps integer, laps integer, h jsonb)
  on conflict (user_id, id) do update set
    rev  = excluded.rev,
    ts   = greatest(t.ts, excluded.ts),
    del  = case when excluded.ts > t.ts then excluded.del  else t.del  end,
    k    = case when excluded.ts > t.ts then excluded.k    else t.k    end,
    n    = case when excluded.ts > t.ts then excluded.n    else t.n    end,
    q    = case when excluded.ts > t.ts then excluded.q    else t.q    end,
    a    = case when excluded.ts > t.ts then excluded.a    else t.a    end,
    tm   = greatest(t.tm, excluded.tm),
    st   = case when excluded.tm > t.tm then excluded.st   else t.st   end,
    step = case when excluded.tm > t.tm then excluded.step else t.step end,
    s    = case when excluded.tm > t.tm then excluded.s    else t.s    end,
    d    = case when excluded.tm > t.tm then excluded.d    else t.d    end,
    due  = case when excluded.tm > t.tm then excluded.due  else t.due  end,
    last = case when excluded.tm > t.tm then excluded.last else t.last end,
    reps = case when excluded.tm > t.tm then excluded.reps else t.reps end,
    laps = case when excluded.tm > t.tm then excluded.laps else t.laps end,
    h    = excluded.h || t.h
  where excluded.ts > t.ts or excluded.tm > t.tm
     or not t.h ?& array(select jsonb_object_keys(excluded.h));
  get diagnostics nb = row_count;
  bouge := bouge or nb > 0;

  -- 3. Réglages (les plus récents) et jours de série (réunis)
  nj := array(
    select distinct z.j from (
      select unnest(moi.jours) as j
      union all
      select (e.v)::date from jsonb_array_elements_text(coalesce(p -> 'jours', '[]'::jsonb)) e (v)
    ) z order by z.j);
  perso := ots > moi.opts_ts or cardinality(nj) > cardinality(moi.jours);

  -- 4. La place : au-delà de la limite, tout cet envoi est annulé
  select coalesce(sum(200 + octet_length(t.q) + octet_length(t.a) + octet_length(t.h::text)), 0)
    into apres from public.fc_cartes t where t.user_id = uid and t.id = any (ids);
  if apres > avant and (moi.octets + apres - avant > limite
      or pg_total_relation_size('public.fc_cartes') > limite_tous) then
    raise exception 'plein';
  end if;

  if bouge or perso then
    update public.fc_comptes t set
      rev       = neuf,
      octets    = t.octets + apres - avant,
      opts      = case when ots > t.opts_ts then (p -> 'opts') - 'ts' else t.opts end,
      opts_ts   = greatest(t.opts_ts, ots),
      jours     = nj,
      perso_rev = case when perso then neuf else t.perso_rev end
    where t.user_id = uid;
  else
    neuf := moi.rev;
  end if;
  return res || jsonb_build_object('rev', neuf, 'suite', false);
end;
$$;

revoke all on function public.fc_synchro(jsonb) from public, anon;
grant execute on function public.fc_synchro(jsonb) to authenticated;
