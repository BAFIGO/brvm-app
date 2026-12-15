-- A2 – Limite de titres suivis par formule (Découverte 2, Essentiel 5, Investisseur illimité), réglable dans la console.
-- 1. quotas_formules.titres : nombre de titres détenus à la fois (NULL = illimité). Valeurs initiales posées
--    uniquement à la création de la colonne : un réglage fait ensuite dans la console n'est jamais écrasé.
-- 2. Contrôle côté serveur (déclencheur sur public.operations) : un ACHAT d'un titre qui n'est pas déjà détenu
--    est refusé si la limite est atteinte. Les lignes existantes restent intactes et visibles ; renforcer une ligne
--    déjà détenue, vendre, noter un dividende restent possibles. Une ligne entièrement vendue libère une place.
--    Quantités ajustées des fractionnements (même méthode que l'application).
-- 3. _quotas renvoie aussi « titres » ; admin_modifier_quotas reçoit p_titres (nouvelle signature à 6 paramètres,
--    l'ancienne à 5 paramètres est conservée telle quelle pour la console déjà en production).
-- Idempotent : rejouable sans risque. Retour arrière : supabase/rollback/20261215051500_a2_limite_titres_formule.sql

do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'quotas_formules' and column_name = 'titres') then
    alter table public.quotas_formules add column titres integer;
    update public.quotas_formules set titres = case formule when 'decouverte' then 2 when 'essentiel' then 5 else null end;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'quotas_formules_titres_check'
                 and conrelid = 'public.quotas_formules'::regclass) then
    alter table public.quotas_formules add constraint quotas_formules_titres_check CHECK ((titres is null or titres >= 0));
  end if;
end $$;

-- Titres détenus par une personne (quantité nette > 0), en ignorant éventuellement une opération (modification).
CREATE OR REPLACE FUNCTION public._titres_detenus(p_user uuid, p_sauf bigint)
 RETURNS text[]
 LANGUAGE sql
 VOLATILE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(array_agg(t.ticker), '{}') from (
    select o.ticker
    from public.operations o
    where o.user_id = p_user and o.ticker is not null and o.type in ('ACHAT', 'VENTE')
      and (p_sauf is null or o.id <> p_sauf)
    group by o.ticker
    having sum(case o.type when 'ACHAT' then 1 else -1 end * coalesce(o.quantite, 0)
               * coalesce((select exp(sum(ln(f.facteur))) from public.fractionnements f
                           where f.ticker = o.ticker and o.date < f.date), 1)) > 1e-9
  ) t;
$function$
;

CREATE OR REPLACE FUNCTION public._limite_titres()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare f text; lim integer; detenus text[];
begin
  if new.type <> 'ACHAT' or new.ticker is null then return new; end if;
  -- ligne au nom d'un autre compte : rien n'est révélé ici, la RLS de public.operations la refuse ensuite
  if auth.uid() is not null and new.user_id is distinct from auth.uid() then return new; end if;
  if tg_op = 'UPDATE' and old.type = 'ACHAT' and old.ticker is not distinct from new.ticker and old.user_id = new.user_id then
    return new;
  end if;
  f := public.formule_effective(new.user_id);
  select q.titres into lim from public.quotas_formules q where q.formule = f;
  if lim is null then return new; end if;
  detenus := public._titres_detenus(new.user_id, case when tg_op = 'UPDATE' then new.id end);
  if new.ticker = any(detenus) or coalesce(array_length(detenus, 1), 0) < lim then return new; end if;
  raise exception '%', case f
    when 'decouverte' then format('Avec la formule Découverte, %s titres suivis à la fois : vos lignes actuelles restent visibles. Passez à Essentiel pour suivre plus de titres.', lim)
    when 'essentiel' then format('Avec la formule Essentiel, %s titres suivis à la fois : vos lignes actuelles restent visibles. Passez à Investisseur pour suivre plus de titres.', lim)
    else format('Votre formule permet %s titres suivis à la fois : vos lignes actuelles restent visibles.', lim) end
    using errcode = 'P0001';
end; $function$
;

drop trigger if exists limite_titres on public.operations;
CREATE TRIGGER limite_titres BEFORE INSERT OR UPDATE OF type, ticker, user_id ON public.operations
  FOR EACH ROW EXECUTE FUNCTION public._limite_titres();

CREATE OR REPLACE FUNCTION public._quotas(p_formule text, p_user uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'questions', case when q.formule = 'decouverte' and q.questions_debut > 0
                       and (select u.created_at from auth.users u where u.id = p_user) > now() - interval '7 days'
                      then q.questions_debut else q.questions end,
    'approfondies', q.approfondies, 'pages', q.pages, 'titres', q.titres)
  from public.quotas_formules q where q.formule = coalesce(p_formule, 'decouverte');
$function$
;

CREATE OR REPLACE FUNCTION public.admin_modifier_quotas(p_formule text, p_questions integer, p_questions_debut integer, p_approfondies integer, p_pages integer, p_titres integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('abonnements.manage');
  if least(p_questions, p_questions_debut, p_approfondies, p_pages) < 0 or greatest(p_questions, p_questions_debut, p_approfondies, p_pages) > 10000
     or p_titres < 0 or p_titres > 10000 then
    raise exception 'Quota invalide' using errcode = '22023'; end if;
  update public.quotas_formules set questions = p_questions, questions_debut = p_questions_debut, approfondies = p_approfondies,
    pages = p_pages, titres = p_titres, maj_le = now() where formule = p_formule;
  if not found then raise exception 'Formule inconnue'; end if;
  perform public._journaliser('quotas.modifies', p_formule, null, format('%s questions (%s la 1re semaine), %s approfondies, %s pages, titres suivis : %s',
    p_questions, p_questions_debut, p_approfondies, p_pages, coalesce(p_titres::text, 'illimité')));
end; $function$
;

-- Droits, comme les autres fonctions : jamais anonymes ; _titres_detenus réservé au serveur.
revoke execute on function public._titres_detenus(uuid, bigint) from public, anon, authenticated;
revoke execute on function public._limite_titres() from public, anon;
revoke execute on function public.admin_modifier_quotas(text, integer, integer, integer, integer, integer) from public, anon;
grant execute on function public._titres_detenus(uuid, bigint) to service_role;
grant execute on function public._limite_titres() to authenticated, service_role;
grant execute on function public.admin_modifier_quotas(text, integer, integer, integer, integer, integer) to authenticated, service_role;
