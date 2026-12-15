-- Retour arrière de 20261215023000_c7_avis_mis_en_avant_vitrine.sql : rétablit avis_publics
-- telle que livrée dans 20261202230000_structure_initiale.sql. Idempotent ; aucune donnée modifiée.

CREATE OR REPLACE FUNCTION public.avis_publics()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'nombre', (select count(*) from public.avis),
    'moyenne', (select round(avg(note)::numeric, 1) from public.avis),
    'carrousel', coalesce((
      select jsonb_agg(jsonb_build_object('nom', a.nom_affiche, 'ville', a.ville, 'note', a.note,
                                          'commentaire', a.commentaire, 'date', a.modifie_le::date) order by a.score desc)
      from (
        select v.*, 0.45 * v.note / 5.0
                  + 0.20 * least(length(v.commentaire), 280) / 280.0
                  + 0.25 * exp(-extract(epoch from (now() - v.modifie_le)) / 86400.0 / 180.0)
                  + case when v.mis_en_avant then 0.10 else 0 end as score
        from public.avis v
        where v.statut = 'publie' and v.note >= 4 and length(coalesce(v.commentaire, '')) >= 20
        order by score desc
        limit 10
      ) a), '[]'::jsonb));
$function$
;
