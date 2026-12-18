-- C15 – CT-BAF-003 / ANO-001 : « La communauté en chiffres » ne s'affiche pas sur la vitrine du site de test.
-- Cause : les chiffres ne sont publiés qu'à partir de 100 épargnants actifs (seuil fixé en base, sans réglage) et
-- arrondis (à la dizaine pour les comptes, à 100 000 F près pour les montants) : avec quelques comptes de test, la
-- vitrine n'affiche que la phrase d'accueil, ou rien du tout quand tous les chiffres arrondis valent 0.
-- 1. Nouveau paramètre « seuil_chiffres_publics » dans la console (Paramètres du moteur), défaut 100, de 1 à 100 000.
--    Aucune valeur n'est posée par cette migration : sans réglage, la production garde exactement son comportement.
-- 2. _calculer_chiffres_communaute : seuil d'au moins 100 → chiffres arrondis (inchangé) ; seuil abaissé → chiffres
--    exacts (site de test uniquement).
-- 3. chiffres_communaute : recalcul immédiat quand le seuil vient d'être modifié (sinon toutes les 6 heures, inchangé).
-- Le moteur brvm-portefeuille ignore les clés qu'il ne connaît pas : aucun effet sur le traitement du soir.
-- Idempotent (CREATE OR REPLACE, droits conservés). Retour arrière : supabase/rollback/20261215061500_c15_chiffres_communaute_seuil_reglable.sql

CREATE OR REPLACE FUNCTION public._parametres_definis()
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$ select '[
  {"cle": "min_ligne_fcfa", "libelle": "Montant minimal d''une ligne proposée", "unite": "F", "type": "nombre",
   "defaut": 50000, "min": 10000, "max": 1000000,
   "aide": "Sous ce montant, une ligne n''est pas proposée (frais minimum des SGI). Plus élevé = moins de lignes."},
  {"cle": "poids_max_secteur", "libelle": "Poids maximal d''un secteur (poche actions)", "unite": "%", "type": "taux",
   "defaut": 0.40, "min": 0.20, "max": 1,
   "aide": "Limite la concentration sectorielle des actions proposées."},
  {"cle": "seuil_ordre_pct", "libelle": "Ordre minimal (part du portefeuille)", "unite": "%", "type": "taux",
   "defaut": 0.02, "min": 0, "max": 0.10,
   "aide": "Les ajustements plus petits sont ignorés pour éviter des frais inutiles."},
  {"cle": "seuil_investissement_fcfa", "libelle": "Seuil d''investissement de l''épargne", "unite": "F", "type": "nombre",
   "defaut": 100000, "min": 50000, "max": 2000000,
   "aide": "À partir de ce montant mis de côté, l''application invite l''utilisateur à envoyer son épargne à sa SGI (au moins 2 lignes de 50 000 F, pour limiter le poids des frais)."},
  {"cle": "titres_exclus", "libelle": "Actions exclues des propositions", "unite": "", "type": "codes",
   "defaut": [], "aide": "Codes BRVM jamais proposés à l''achat (ex. données douteuses, opération sur titre en cours)."},
  {"cle": "seuil_chiffres_publics", "libelle": "Seuil d''affichage de « La communauté en chiffres »", "unite": "épargnants", "type": "compte",
   "defaut": 100, "min": 1, "max": 100000,
   "aide": "Nombre d''épargnants actifs (30 derniers jours) à partir duquel la vitrine affiche les chiffres de la communauté ; en dessous, elle affiche « La communauté Bafi Finance démarre… ». À partir de 100, les chiffres sont arrondis ; en dessous de 100 ils sont affichés exacts : réglage réservé au site de test, en production gardez au moins 100 pour qu''aucun montant individuel ne se devine. Effet immédiat sur la vitrine."},
  {"cle": "mode_recommandation", "libelle": "Mode des portefeuilles", "unite": "", "type": "choix",
   "defaut": "proposition", "options": [
     {"valeur": "proposition", "libelle": "Proposition : l''application propose un portefeuille"},
     {"valeur": "simulation", "libelle": "Simulation : l''utilisateur fixe ses règles, l''outil calcule"}],
   "aide": "Bascule de prudence réglementaire. En simulation, l''application et l''e-mail du soir présentent un calcul fait à partir des réglages de l''utilisateur, jamais une recommandation. Effet immédiat dans l''application, au prochain traitement pour l''e-mail."}
]'::jsonb; $function$
;

CREATE OR REPLACE FUNCTION public._calculer_chiffres_communaute()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  seuil   integer := 100;
  actifs  integer; cercles_actifs integer; versements_semaine integer;
  epargne numeric; investi numeric; regul numeric;
  r jsonb;
begin
  begin
    seuil := coalesce((select round((valeur #>> '{}')::numeric)::integer from public.parametres_moteur where cle = 'seuil_chiffres_publics'), 100);
  exception when others then seuil := 100;
  end;
  if seuil < 1 then seuil := 1; end if;

  create temporary table if not exists pg_temp._exclus (user_id uuid primary key) on commit drop;
  truncate pg_temp._exclus;
  insert into pg_temp._exclus select distinct user_id from public.user_roles on conflict do nothing;
  insert into pg_temp._exclus select id from public.profils where coalesce(suspendu, false) on conflict do nothing;

  create temporary table if not exists pg_temp._actifs (user_id uuid primary key) on commit drop;
  truncate pg_temp._actifs;
  insert into pg_temp._actifs
    select m.user_id from public.coffre_mouvements m
     where m.type = 'VERSEMENT' and m.date >= current_date - 30 and m.date <= current_date
       and not exists (select 1 from pg_temp._exclus x where x.user_id = m.user_id)
    union
    select o.user_id from public.operations o
     where o.date >= current_date - 30 and o.date <= current_date
       and not exists (select 1 from pg_temp._exclus x where x.user_id = o.user_id)
  on conflict do nothing;
  select count(*) into actifs from pg_temp._actifs;

  if actifs < seuil then
    r := jsonb_build_object('seuil_atteint', false);
  else
    -- cercles actifs : visibles, au moins 2 membres, dont au moins un actif ces 30 derniers jours
    select count(*) into cercles_actifs from public.cercles c
     where not coalesce(c.masque, false)
       and (select count(*) from public.cercle_membres cm where cm.cercle_id = c.id) >= 2
       and exists (select 1 from public.cercle_membres cm join pg_temp._actifs a on a.user_id = cm.user_id where cm.cercle_id = c.id);

    -- épargne déclarée depuis le lancement (versements), plafonnée par versement puis par personne
    select coalesce(sum(least(t, 100000000)), 0) into epargne from (
      select m.user_id, sum(least(m.montant, 5000000)) t from public.coffre_mouvements m
       where m.type = 'VERSEMENT' and m.date <= current_date
         and not exists (select 1 from pg_temp._exclus x where x.user_id = m.user_id)
       group by m.user_id) s;

    -- investi en bourse déclaré : achats enregistrés (quantité × prix), plafonnés par achat puis par personne
    select coalesce(sum(least(t, 100000000)), 0) into investi from (
      select o.user_id, sum(least(coalesce(o.quantite, 0) * coalesce(o.prix, 0), 50000000)) t from public.operations o
       where o.type = 'ACHAT' and o.date <= current_date
         and not exists (select 1 from pg_temp._exclus x where x.user_id = o.user_id)
       group by o.user_id) s;

    select count(*) into versements_semaine from public.coffre_mouvements m
     where m.type = 'VERSEMENT' and m.date >= current_date - 6 and m.date <= current_date
       and not exists (select 1 from pg_temp._exclus x where x.user_id = m.user_id);

    -- régularité moyenne du mois (indicateur publié par chacun pour ses cercles, déjà sans montant)
    select avg(e.regularite) into regul from public.epargne_publique e
     where e.mois = to_char(current_date, 'YYYY-MM') and e.regularite is not null
       and not exists (select 1 from pg_temp._exclus x where x.user_id = e.user_id);

    -- seuil d'au moins 100 (production) : chiffres arrondis ; seuil abaissé (site de test) : chiffres exacts
    r := jsonb_build_object(
      'seuil_atteint', true,
      'epargnants_actifs', case when seuil >= 100 then public._arrondi_vitrine(actifs) else actifs end,
      'cercles_actifs', case when seuil < 100 then nullif(cercles_actifs, 0)
                             when cercles_actifs >= 5 then public._arrondi_vitrine(cercles_actifs) else null end,
      'total_epargne', case when seuil >= 100 then public._arrondi_vitrine(epargne) else round(epargne) end,
      'total_investi', case when seuil >= 100 then public._arrondi_vitrine(investi) else round(investi) end,
      'versements_semaine', case when seuil >= 100 then public._arrondi_vitrine(versements_semaine) else versements_semaine end,
      'regularite_sur_10', case when regul is null then null else round(regul * 10) end);
  end if;

  insert into public.chiffres_communaute (id, donnees, calcule_le) values (1, r, now())
  on conflict (id) do update set donnees = excluded.donnees, calcule_le = excluded.calcule_le;
  return r;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.chiffres_communaute()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d jsonb; quand timestamptz; regle timestamptz;
begin
  select donnees, calcule_le into d, quand from public.chiffres_communaute where id = 1;
  select pm.modifie_le into regle from public.parametres_moteur pm where pm.cle = 'seuil_chiffres_publics';
  -- recalcul toutes les 6 heures, ou tout de suite si le seuil a été modifié dans la console depuis le dernier calcul
  if quand is null or quand < now() - interval '6 hours' or (regle is not null and regle > quand) then
    if pg_try_advisory_xact_lock(4818) then                -- un seul calcul à la fois
      d := public._calculer_chiffres_communaute();
      quand := now();
    end if;
  end if;
  return coalesce(d, jsonb_build_object('seuil_atteint', false)) || jsonb_build_object('maj', quand);
end;
$function$
;
