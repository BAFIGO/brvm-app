-- Étape 3.6 — Contrôle de sécurité
-- Retire l'accès direct (depuis le navigateur) aux fonctions internes de la base.
-- Appliqué sur bafi-finance-staging le 3 décembre 2026.
-- À appliquer sur la production seulement après accord.

do $$
declare r record;
begin
  -- Fonctions internes et déclencheurs : appelées seulement par d'autres fonctions,
  -- jamais directement par l'application.
  for r in select p.oid::regprocedure as sig
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in (
             '_limite_projets', '_limite_cercles', '_prix_demande',
             '_capacite_cercle', '_demandes_max', '_limite_appartenance',
             '_pseudo', '_pseudo_moi', '_quotas',
             'formule_effective', 'seuil_investissement')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', r.sig);
  end loop;

  -- Fonctions réservées aux utilisateurs connectés : plus d'accès anonyme.
  for r in select p.oid::regprocedure as sig
           from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in (
             'admin_messages', 'admin_maj_message', 'has_permission',
             'est_suspendu', '_facteur_fract')
  loop
    execute format('revoke execute on function %s from public, anon', r.sig);
  end loop;
end $$;

-- mon_epargne() (fonction appelée par l'application) a besoin de seuil_investissement().
grant execute on function public.seuil_investissement() to authenticated;
