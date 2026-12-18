-- B1 – Calendrier des dividendes (maquette validée le 15/12/2026).
-- Table publiée chaque soir par le moteur brvm-portefeuille (brvm/publish.py, dividendes_titres) : dividendes détachés
-- depuis 400 jours et dividendes annoncés, montants NETS par action, non ajustés des fractionnements.
-- Lecture réservée à la formule Investisseur, contrôlée par la RLS (et non par l'application) ; écriture : service_role.
-- Aucune donnée personnelle : seulement des événements publics de la BRVM. Le calcul « à enregistrer / à venir » se fait
-- dans l'application à partir du journal de la personne, qui reste protégé par la RLS de public.operations.
-- Idempotent. Retour arrière : supabase/rollback/20261215100000_b1_dividendes_titres.sql

create table if not exists public.dividendes_titres (
  code text not null,
  ex_date date not null,
  paiement date,
  montant numeric not null,
  exercice integer,
  source text,
  maj_le timestamp with time zone default now() not null,
  constraint dividendes_titres_pkey primary key (code, ex_date),
  constraint dividendes_titres_montant_check check (montant >= 0)
);

alter table public.dividendes_titres enable row level security;
revoke all on table public.dividendes_titres from public, anon, authenticated;
grant select on table public.dividendes_titres to authenticated;
grant all on table public.dividendes_titres to service_role;

drop policy if exists dividendes_titres_investisseur on public.dividendes_titres;
create policy dividendes_titres_investisseur on public.dividendes_titres as permissive for select to authenticated
  using ((select public.formule_effective(auth.uid())) = 'investisseur');
