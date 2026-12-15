-- C7 – CT-BAF-118 / ANO-017 : un avis publié et mis en avant depuis la console apparaît sur la vitrine.
-- Avant : le carrousel ne retenait que les avis publiés notés 4 ou 5 avec un commentaire de 20 caractères au moins,
-- et la vitrine masquait la section sous 3 avis : un avis mis en avant pouvait ne jamais s'afficher.
-- Désormais : un avis publié ET mis en avant (commentaire non vide) est toujours retenu et passe en tête ;
-- le nombre d'avis mis en avant est renvoyé ('mis_en_avant') pour que la vitrine affiche la section dès le premier.
-- Seuls les avis au statut « publie » (accord de publication de l'auteur, modération) sont exposés, comme avant.
-- Idempotent (CREATE OR REPLACE, droits conservés). Retour arrière : supabase/rollback/20261215023000_c7_avis_mis_en_avant_vitrine.sql

CREATE OR REPLACE FUNCTION public.avis_publics()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'nombre', (select count(*) from public.avis),
    'moyenne', (select round(avg(note)::numeric, 1) from public.avis),
    'mis_en_avant', (select count(*) from public.avis v
                     where v.statut = 'publie' and v.mis_en_avant and length(trim(coalesce(v.commentaire, ''))) > 0),
    'carrousel', coalesce((
      select jsonb_agg(jsonb_build_object('nom', a.nom_affiche, 'ville', a.ville, 'note', a.note,
                                          'commentaire', a.commentaire, 'date', a.modifie_le::date) order by a.mis_en_avant desc, a.score desc)
      from (
        select v.*, 0.45 * v.note / 5.0
                  + 0.20 * least(length(v.commentaire), 280) / 280.0
                  + 0.25 * exp(-extract(epoch from (now() - v.modifie_le)) / 86400.0 / 180.0)
                  + case when v.mis_en_avant then 0.10 else 0 end as score
        from public.avis v
        where v.statut = 'publie'
          and ((v.note >= 4 and length(coalesce(v.commentaire, '')) >= 20)
               or (v.mis_en_avant and length(trim(coalesce(v.commentaire, ''))) > 0))
        order by v.mis_en_avant desc, score desc
        limit 10
      ) a), '[]'::jsonb));
$function$
;
