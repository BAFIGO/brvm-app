-- Droits de la clé serveur (service_role) sur le schéma public, identiques à la production.
-- Un nouveau projet Supabase ne les donne pas toujours d'office : sans eux, la collecte
-- (brvm-portefeuille, « Publier vers l'application ») est refusée (erreur 42501).
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;
