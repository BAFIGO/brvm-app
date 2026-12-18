-- Retour arrière de 20261215100000_b1_dividendes_titres.sql : supprime la table des dividendes publiés par le moteur.
-- Aucune donnée d'utilisateur n'est touchée (le moteur la republie au prochain traitement si la migration est rejouée).
-- À exécuter APRÈS le retour arrière de l'application (sinon l'écran « Mes dividendes » affiche « indisponible »). Idempotent.
drop policy if exists dividendes_titres_investisseur on public.dividendes_titres;
drop table if exists public.dividendes_titres;
