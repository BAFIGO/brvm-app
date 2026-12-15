-- Retour arrière de 20261215110000_b2_planchers_perso.sql : rétablit v_alertes_positions sans les planchers personnels
-- (la colonne plancher_source, ajoutée en fin de vue, impose de recréer la vue : DROP puis CREATE, droits rétablis),
-- puis supprime la table planchers_perso (les planchers fixés par les utilisateurs sont perdus). Idempotent.
-- À exécuter APRÈS le retour arrière de l'application.
do $rollback$
declare d text;
begin
  if to_regclass('public.v_alertes_positions') is null then return; end if;
  d := pg_get_viewdef('public.v_alertes_positions'::regclass, true);
  if position('plancher_source' in d) = 0 then return; end if;
  d := regexp_replace(d, '\n\s*LEFT JOIN (public\.)?planchers_perso pp ON pp\.user_id = p\.user_id AND pp\.ticker = p\.ticker', '');
  d := regexp_replace(d, 'SELECT COALESCE\(pp\.plancher, GREATEST\(', 'SELECT GREATEST(');
  d := regexp_replace(d, '\* 0\.85\)\) AS plancher,\s*pp\.plancher IS NOT NULL AS perso\) s', '* 0.85) AS plancher) s');
  d := regexp_replace(d, 'END AS motif,\s*CASE\s*WHEN s\.perso THEN ''perso''::text\s*ELSE ''auto''::text\s*END AS plancher_source', 'END AS motif');
  d := regexp_replace(d, ',\s*act\.plancher_source', '');
  d := regexp_replace(d, ',\s*NULL::text AS plancher_source', '', 'g');
  if position('plancher_source' in d) > 0 or position('planchers_perso' in d) > 0 or position('pp.' in d) > 0 then
    raise exception 'B2 retour arrière : définition inattendue, rien n''est modifié';
  end if;
  drop view public.v_alertes_positions;
  execute 'create view public.v_alertes_positions with (security_invoker=true) as ' || d;
  grant all on public.v_alertes_positions to anon, authenticated, service_role;
end $rollback$;
drop table if exists public.planchers_perso;
