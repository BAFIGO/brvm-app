-- Retour arrière de 20261215051500_a2_limite_titres_formule.sql : retire la limite de titres suivis.
-- Supprime le déclencheur, les fonctions ajoutées et la colonne quotas_formules.titres (les réglages de titres
-- saisis dans la console sont perdus) ; rétablit _quotas telle que livrée dans 20261202230000_structure_initiale.sql.
-- Aucune opération des utilisateurs n'est modifiée. Idempotent.
-- À exécuter APRÈS le retour arrière de la console (admin.js) si celle-ci appelle déjà la signature à 6 paramètres.

drop trigger if exists limite_titres on public.operations;
drop function if exists public._limite_titres();
drop function if exists public._titres_detenus(uuid, bigint);
drop function if exists public.admin_modifier_quotas(text, integer, integer, integer, integer, integer);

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
    'approfondies', q.approfondies, 'pages', q.pages)
  from public.quotas_formules q where q.formule = coalesce(p_formule, 'decouverte');
$function$
;

alter table public.quotas_formules drop constraint if exists quotas_formules_titres_check;
alter table public.quotas_formules drop column if exists titres;
