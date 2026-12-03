-- Structure de la base Bafi Finance (copie de la production, sans aucune donnée)
-- Source : projet bafi-finance-prod, lue le 2 décembre 2026.
-- Appliquée à bafi-finance-staging le 3 décembre 2026.
-- Contenu : extensions, tables, contraintes, index, fonctions, vue, déclencheurs,
-- règles RLS, droits d'accès, espaces de stockage et tâche de nettoyage programmée.
-- Volontairement absent : la tâche « bafibourse-rappels » (elle appelle l'adresse de la production)
-- et les secrets du coffre (Vault).

-- ===== copie_prod_01_extensions_tables =====
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create sequence if not exists public.budget_lectures_id_seq;

create table public.abonnement_demandes (
  id bigint generated always as identity not null,
  user_id uuid default auth.uid() not null,
  objet text not null,
  moyen text,
  reference text,
  statut text default 'en_attente'::text not null,
  cree_le timestamp with time zone default now() not null,
  traite_le timestamp with time zone,
  montant integer,
  constraint abonnement_demandes_pkey PRIMARY KEY (id),
  constraint abonnement_demandes_moyen_check CHECK ((moyen = ANY (ARRAY['wave'::text, 'orange_money'::text, 'autre'::text]))),
  constraint abonnement_demandes_objet_check CHECK ((objet = ANY (ARRAY['essentiel_mois'::text, 'essentiel_an'::text, 'essentiel_3mois'::text, 'investisseur_mois'::text, 'investisseur_an'::text, 'pack_questions'::text, 'pack_pages'::text]))),
  constraint abonnement_demandes_reference_check CHECK ((length(reference) <= 60)),
  constraint abonnement_demandes_statut_check CHECK ((statut = ANY (ARRAY['en_attente'::text, 'activee'::text, 'refusee'::text])))
);
create table public.abonnements (
  user_id uuid not null,
  formule text default 'decouverte'::text not null,
  fin timestamp with time zone,
  essai boolean default false not null,
  source text default 'essai'::text not null,
  maj_le timestamp with time zone default now() not null,
  constraint abonnements_pkey PRIMARY KEY (user_id),
  constraint abonnements_formule_check CHECK ((formule = ANY (ARRAY['decouverte'::text, 'essentiel'::text, 'investisseur'::text]))),
  constraint abonnements_source_check CHECK ((source = ANY (ARRAY['essai'::text, 'paiement'::text, 'console'::text, 'parrainage'::text])))
);
create table public.actions_analyse (
  date date not null,
  code text not null,
  nom text,
  secteur text,
  cours numeric,
  var_1j numeric,
  rendement_div numeric,
  score numeric,
  decision text,
  limite_achat numeric,
  stop numeric,
  objectif numeric,
  prevision_6m numeric,
  per numeric,
  decote numeric,
  note_fondamentale text,
  qte_max_jour numeric,
  raisons text,
  courbe jsonb,
  "analyse" jsonb,
  historique_annuel jsonb,
  constraint actions_analyse_pkey PRIMARY KEY (date, code)
);
create table public.annonces (
  id bigint generated always as identity not null,
  message text not null,
  niveau text default 'info'::text not null,
  debut timestamp with time zone default now() not null,
  fin timestamp with time zone,
  actif boolean default true not null,
  cree_par text,
  cree_le timestamp with time zone default now() not null,
  constraint annonces_pkey PRIMARY KEY (id),
  constraint annonces_message_check CHECK (((length(message) >= 1) AND (length(message) <= 500))),
  constraint annonces_niveau_check CHECK ((niveau = ANY (ARRAY['info'::text, 'attention'::text, 'maintenance'::text])))
);
create table public.anomalies_donnees (
  id bigint generated always as identity not null,
  cle text not null,
  domaine text not null,
  code text not null,
  champ text,
  valeur numeric,
  detail text not null,
  gravite text default 'moyenne'::text not null,
  ref text,
  statut text default 'ouverte'::text not null,
  detecte_le timestamp with time zone default now() not null,
  vu_le timestamp with time zone default now() not null,
  traite_le timestamp with time zone,
  traite_par uuid,
  note text,
  constraint anomalies_donnees_cle_key UNIQUE (cle),
  constraint anomalies_donnees_pkey PRIMARY KEY (id),
  constraint anomalies_donnees_domaine_check CHECK ((domaine = ANY (ARRAY['financier'::text, 'technique'::text, 'dividendes'::text, 'fractionnements'::text]))),
  constraint anomalies_donnees_gravite_check CHECK ((gravite = ANY (ARRAY['haute'::text, 'moyenne'::text, 'basse'::text]))),
  constraint anomalies_donnees_note_check CHECK (((note IS NULL) OR (length(note) <= 300))),
  constraint anomalies_donnees_statut_check CHECK ((statut = ANY (ARRAY['ouverte'::text, 'corrigee'::text, 'ignoree'::text, 'resolue'::text])))
);
create table public.audit_log (
  id bigint generated always as identity not null,
  quand timestamp with time zone default now() not null,
  acteur uuid,
  acteur_email text,
  action text not null,
  cible text,
  details jsonb,
  motif text,
  constraint audit_log_pkey PRIMARY KEY (id)
);
create table public.avis (
  user_id uuid not null,
  note smallint not null,
  commentaire text,
  publication boolean default false not null,
  nom_affiche text,
  ville text,
  statut text default 'prive'::text not null,
  mis_en_avant boolean default false not null,
  motif_refus text,
  cree_le timestamp with time zone default now() not null,
  modifie_le timestamp with time zone default now() not null,
  modere_le timestamp with time zone,
  modere_par text,
  recommandation smallint,
  constraint avis_pkey PRIMARY KEY (user_id),
  constraint avis_commentaire_check CHECK (((commentaire IS NULL) OR (length(commentaire) <= 400))),
  constraint avis_nom_affiche_check CHECK (((nom_affiche IS NULL) OR (length(nom_affiche) <= 40))),
  constraint avis_note_check CHECK (((note >= 1) AND (note <= 5))),
  constraint avis_recommandation_check CHECK (((recommandation >= 0) AND (recommandation <= 10))),
  constraint avis_statut_check CHECK ((statut = ANY (ARRAY['prive'::text, 'en_attente'::text, 'publie'::text, 'refuse'::text]))),
  constraint avis_ville_check CHECK (((ville IS NULL) OR (length(ville) <= 40)))
);
create table public.avis_demandes (
  id bigint generated always as identity not null,
  user_id uuid default auth.uid() not null,
  declencheur text not null,
  reponse text not null,
  note smallint,
  cree_le timestamp with time zone default now() not null,
  constraint avis_demandes_pkey PRIMARY KEY (id),
  constraint avis_demandes_declencheur_check CHECK ((declencheur = ANY (ARRAY['trophee'::text, 'transfert'::text, 'dividende'::text, 'achat'::text, 'fidelite'::text, 'premiers_pas'::text]))),
  constraint avis_demandes_note_check CHECK (((note IS NULL) OR ((note >= 1) AND (note <= 5)))),
  constraint avis_demandes_reponse_check CHECK ((reponse = ANY (ARRAY['proposee'::text, 'donnee'::text, 'plus_tard'::text, 'jamais'::text, 'fermee'::text])))
);
create table public.bafibot_etat (
  user_id uuid default auth.uid() not null,
  alertes_vues text[] default '{}'::text[] not null,
  maj_le timestamp with time zone default now() not null,
  constraint bafibot_etat_pkey PRIMARY KEY (user_id),
  constraint bafibot_etat_alertes_vues_check CHECK ((cardinality(alertes_vues) <= 200))
);
create table public.bafibot_messages (
  id bigint generated always as identity not null,
  user_id uuid default auth.uid() not null,
  role text not null,
  contenu text not null,
  sources jsonb,
  cree_le timestamp with time zone default now() not null,
  constraint bafibot_messages_pkey PRIMARY KEY (id),
  constraint bafibot_messages_contenu_check CHECK (((char_length(contenu) >= 1) AND (char_length(contenu) <= 20000))),
  constraint bafibot_messages_role_check CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text]))),
  constraint bafibot_messages_sources_check CHECK (((sources IS NULL) OR ((jsonb_typeof(sources) = 'array'::text) AND (pg_column_size(sources) < 8000))))
);
create table public.budget_lectures (
  id bigint default nextval('budget_lectures_id_seq'::regclass) not null,
  user_id uuid not null,
  statut text default 'ok'::text not null,
  cree_le timestamp with time zone default now() not null,
  constraint budget_lectures_pkey PRIMARY KEY (id)
);
alter sequence public.budget_lectures_id_seq owned by public.budget_lectures.id;
create table public.budget_mouvements (
  id bigint generated always as identity not null,
  user_id uuid default auth.uid() not null,
  date date default CURRENT_DATE not null,
  type text not null,
  montant numeric default 0 not null,
  categorie text,
  enveloppe text,
  recurrent boolean default false not null,
  credit boolean default false not null,
  note text,
  cree_le timestamp with time zone default now() not null,
  constraint budget_mouvements_pkey PRIMARY KEY (id),
  constraint budget_mouvements_categorie_check CHECK ((length(categorie) <= 30)),
  constraint budget_mouvements_enveloppe_check CHECK ((enveloppe = ANY (ARRAY['besoins'::text, 'envies'::text]))),
  constraint budget_mouvements_montant_check CHECK (((montant >= (0)::numeric) AND (montant < '1000000000000'::numeric))),
  constraint budget_mouvements_note_check CHECK ((length(note) <= 200)),
  constraint budget_mouvements_type_check CHECK ((type = ANY (ARRAY['revenu'::text, 'depense'::text, 'rien'::text])))
);
create table public.budget_profils (
  user_id uuid not null,
  mode text default 'simple'::text not null,
  rythme text default 'mois'::text not null,
  revenu numeric default 0 not null,
  profil text default 'equilibre'::text not null,
  objectif_nom text,
  objectif_icone text,
  objectif_montant numeric,
  cree_le timestamp with time zone default now() not null,
  maj_le timestamp with time zone default now() not null,
  jour_paie smallint,
  objectif_date date,
  age smallint,
  charges jsonb,
  constraint budget_profils_pkey PRIMARY KEY (user_id),
  constraint budget_profils_age_check CHECK (((age >= 12) AND (age <= 100))),
  constraint budget_profils_jour_paie_check CHECK (((jour_paie >= 1) AND (jour_paie <= 31))),
  constraint budget_profils_mode_check CHECK ((mode = ANY (ARRAY['simple'::text, 'complet'::text]))),
  constraint budget_profils_objectif_icone_check CHECK ((length(objectif_icone) <= 20)),
  constraint budget_profils_objectif_montant_check CHECK (((objectif_montant IS NULL) OR ((objectif_montant >= (0)::numeric) AND (objectif_montant < '1000000000000'::numeric)))),
  constraint budget_profils_objectif_nom_check CHECK ((length(objectif_nom) <= 80)),
  constraint budget_profils_profil_check CHECK ((profil = ANY (ARRAY['equilibre'::text, 'batisseur'::text, 'fourmi'::text, 'serre'::text]))),
  constraint budget_profils_revenu_check CHECK (((revenu >= (0)::numeric) AND (revenu < '1000000000000'::numeric))),
  constraint budget_profils_rythme_check CHECK ((rythme = ANY (ARRAY['mois'::text, 'jour'::text])))
);
create table public.budget_projets (
  id bigint generated always as identity not null,
  user_id uuid default auth.uid() not null,
  nom text not null,
  icone text,
  montant numeric,
  date_cible date,
  ordre integer default 0 not null,
  cree_le timestamp with time zone default now() not null,
  realise_le date,
  constraint budget_projets_pkey PRIMARY KEY (id),
  constraint budget_projets_icone_check CHECK ((length(icone) <= 20)),
  constraint budget_projets_montant_check CHECK (((montant IS NULL) OR ((montant >= (0)::numeric) AND (montant < '1000000000000'::numeric)))),
  constraint budget_projets_nom_check CHECK (((length(nom) >= 1) AND (length(nom) <= 60)))
);
create table public.cercle_demandes (
  id bigint generated always as identity not null,
  cercle_id uuid not null,
  user_id uuid not null,
  message text,
  statut text default 'en_attente'::text not null,
  cree_le timestamp with time zone default now() not null,
  traite_le timestamp with time zone,
  constraint cercle_demandes_pkey PRIMARY KEY (id),
  constraint cercle_demandes_message_check CHECK (((message IS NULL) OR (length(message) <= 160))),
  constraint cercle_demandes_statut_check CHECK ((statut = ANY (ARRAY['en_attente'::text, 'acceptee'::text, 'refusee'::text, 'annulee'::text])))
);
create table public.cercle_encouragements (
  id bigint generated always as identity not null,
  cercle_id uuid not null,
  de uuid not null,
  jour date default CURRENT_DATE not null,
  constraint cercle_encouragements_cercle_id_de_jour_key UNIQUE (cercle_id, de, jour),
  constraint cercle_encouragements_pkey PRIMARY KEY (id)
);
create table public.cercle_membres (
  cercle_id uuid not null,
  user_id uuid not null,
  pseudo text not null,
  rejoint_le timestamp with time zone default now() not null,
  constraint cercle_membres_pkey PRIMARY KEY (cercle_id, user_id),
  constraint cercle_membres_pseudo_check CHECK ((length(pseudo) <= 40))
);
create table public.cercle_signalements (
  id bigint generated always as identity not null,
  cercle_id uuid not null,
  user_id uuid not null,
  motif text,
  cree_le timestamp with time zone default now() not null,
  constraint cercle_signalements_cercle_id_user_id_key UNIQUE (cercle_id, user_id),
  constraint cercle_signalements_pkey PRIMARY KEY (id),
  constraint cercle_signalements_motif_check CHECK (((motif IS NULL) OR (length(motif) <= 200)))
);
create table public.cercles (
  id uuid default gen_random_uuid() not null,
  nom text not null,
  code text not null,
  objectif_jours integer default 15 not null,
  createur uuid not null,
  cree_le timestamp with time zone default now() not null,
  objectif_pct integer default 80 not null,
  public boolean default false not null,
  presentation text,
  masque boolean default false not null,
  constraint cercles_code_key UNIQUE (code),
  constraint cercles_pkey PRIMARY KEY (id),
  constraint cercles_nom_check CHECK (((length(TRIM(BOTH FROM nom)) >= 2) AND (length(TRIM(BOTH FROM nom)) <= 40))),
  constraint cercles_objectif_jours_check CHECK (((objectif_jours >= 4) AND (objectif_jours <= 31))),
  constraint cercles_objectif_pct_check CHECK (((objectif_pct >= 50) AND (objectif_pct <= 100))),
  constraint cercles_presentation_check CHECK (((presentation IS NULL) OR (length(presentation) <= 160)))
);
create table public.chiffres_communaute (
  id integer default 1 not null,
  donnees jsonb default '{}'::jsonb not null,
  calcule_le timestamp with time zone default '-infinity'::timestamp with time zone not null,
  constraint chiffres_communaute_pkey PRIMARY KEY (id),
  constraint chiffres_communaute_id_check CHECK ((id = 1))
);
create table public.cibles_profil (
  date date not null,
  profil text not null,
  classe text not null,
  code text not null,
  libelle text,
  poids numeric not null,
  prix numeric,
  rendement_attendu numeric,
  decision text,
  budget_reference numeric,
  constraint cibles_profil_pkey PRIMARY KEY (date, profil, code),
  constraint cibles_profil_profil_check CHECK ((profil = ANY (ARRAY['prudent'::text, 'equilibre'::text, 'dynamique'::text])))
);
create table public.codes_parrain (
  user_id uuid not null,
  code text not null,
  constraint codes_parrain_code_key UNIQUE (code),
  constraint codes_parrain_pkey PRIMARY KEY (user_id)
);
create table public.coffre_mouvements (
  id bigint generated always as identity not null,
  user_id uuid default auth.uid() not null,
  date date not null,
  type text not null,
  montant numeric not null,
  source text default ''::text not null,
  note text,
  cree_le timestamp with time zone default now() not null,
  constraint coffre_mouvements_user_id_date_type_source_key UNIQUE (user_id, date, type, source),
  constraint coffre_mouvements_pkey PRIMARY KEY (id),
  constraint coffre_mouvements_montant_check CHECK ((montant > (0)::numeric)),
  constraint coffre_mouvements_source_check CHECK ((source = ANY (ARRAY[''::text, 'especes'::text, 'banque'::text, 'mobile'::text]))),
  constraint coffre_mouvements_type_check CHECK ((type = ANY (ARRAY['VERSEMENT'::text, 'TRANSFERT'::text, 'RETRAIT'::text])))
);
create table public.coffre_plans (
  user_id uuid default auth.uid() not null,
  montant numeric not null,
  rythme text default 'mensuel'::text not null,
  jours_ouvres boolean default true not null,
  objectif numeric,
  debut date default CURRENT_DATE not null,
  modifie_le timestamp with time zone default now() not null,
  constraint coffre_plans_pkey PRIMARY KEY (user_id),
  constraint coffre_plans_montant_check CHECK ((montant > (0)::numeric)),
  constraint coffre_plans_objectif_check CHECK (((objectif IS NULL) OR (objectif > (0)::numeric))),
  constraint coffre_plans_rythme_check CHECK ((rythme = ANY (ARRAY['quotidien'::text, 'hebdo'::text, 'mensuel'::text])))
);
create table public.corrections_dividendes (
  id bigint generated always as identity not null,
  code text not null,
  exercice integer not null,
  montant numeric,
  ex_date date,
  motif text not null,
  auteur uuid,
  actif boolean default true not null,
  cree_le timestamp with time zone default now() not null,
  constraint corrections_dividendes_pkey PRIMARY KEY (id),
  constraint corrections_dividendes_montant_check CHECK (((montant IS NULL) OR (montant >= (0)::numeric))),
  constraint corrections_dividendes_motif_check CHECK (((length(motif) >= 3) AND (length(motif) <= 300)))
);
create table public.corrections_financieres (
  id bigint generated always as identity not null,
  code text not null,
  exercice integer not null,
  poste text not null,
  valeur numeric not null,
  ancienne numeric,
  motif text not null,
  auteur uuid,
  actif boolean default true not null,
  cree_le timestamp with time zone default now() not null,
  constraint corrections_financieres_pkey PRIMARY KEY (id),
  constraint corrections_financieres_motif_check CHECK (((length(motif) >= 3) AND (length(motif) <= 300)))
);
create table public.corrections_marche (
  id bigint generated always as identity not null,
  quand timestamp with time zone default now() not null,
  par text,
  tableau text not null,
  date date not null,
  code text not null,
  champ text not null,
  ancienne text,
  nouvelle text,
  motif text not null,
  constraint corrections_marche_pkey PRIMARY KEY (id)
);
create table public.credits (
  user_id uuid not null,
  questions integer default 0 not null,
  pages integer default 0 not null,
  expire_le timestamp with time zone,
  constraint credits_pkey PRIMARY KEY (user_id),
  constraint credits_pages_check CHECK ((pages >= 0)),
  constraint credits_questions_check CHECK ((questions >= 0))
);
create table public.documents_legaux (
  id bigint generated always as identity not null,
  type text not null,
  version integer not null,
  titre text not null,
  texte text not null,
  publie_le timestamp with time zone default now() not null,
  publie_par text,
  constraint documents_legaux_type_version_key UNIQUE (type, version),
  constraint documents_legaux_pkey PRIMARY KEY (id),
  constraint documents_legaux_type_check CHECK ((type = ANY (ARRAY['cgu'::text, 'avertissement'::text])))
);
create table public.epargne_publique (
  user_id uuid default auth.uid() not null,
  serie integer default 0 not null,
  record integer default 0 not null,
  unite text default 'jour'::text not null,
  jours_mois integer default 0 not null,
  mois text default to_char(now(), 'YYYY-MM'::text) not null,
  regularite numeric,
  maj_le timestamp with time zone default now() not null,
  tenues_mois integer default 0 not null,
  attendues_mois integer default 0 not null,
  constraint epargne_publique_pkey PRIMARY KEY (user_id),
  constraint epargne_publique_attendues_mois_check CHECK ((attendues_mois >= 0)),
  constraint epargne_publique_jours_mois_check CHECK (((jours_mois >= 0) AND (jours_mois <= 31))),
  constraint epargne_publique_record_check CHECK ((record >= 0)),
  constraint epargne_publique_regularite_check CHECK (((regularite >= (0)::numeric) AND (regularite <= (1)::numeric))),
  constraint epargne_publique_serie_check CHECK ((serie >= 0)),
  constraint epargne_publique_tenues_mois_check CHECK ((tenues_mois >= 0)),
  constraint epargne_publique_unite_check CHECK ((unite = ANY (ARRAY['jour'::text, 'semaine'::text, 'mois'::text])))
);
create table public.etats_financiers (
  code text not null,
  exercice integer not null,
  poste text not null,
  valeur numeric,
  statut text,
  url text,
  maj_le timestamp with time zone default now() not null,
  constraint etats_financiers_pkey PRIMARY KEY (code, exercice, poste)
);
create table public.evenements_titres (
  id bigint generated always as identity not null,
  code text not null,
  date date not null,
  type text not null,
  montant numeric,
  note text,
  cree_le timestamp with time zone default now(),
  constraint evenements_titres_pkey PRIMARY KEY (id),
  constraint evenements_titres_type_check CHECK ((type = ANY (ARRAY['DIVIDENDE'::text, 'COUPON'::text, 'AMORTISSEMENT'::text, 'ECHEANCE'::text])))
);
create table public.fractionnements (
  ticker text not null,
  date date not null,
  facteur numeric not null,
  detecte_le timestamp with time zone default now() not null,
  source text default 'moteur'::text not null,
  motif text,
  constraint fractionnements_pkey PRIMARY KEY (ticker, date),
  constraint fractionnements_facteur_check CHECK ((facteur > (0)::numeric))
);
create table public.gestionnaires_acces (
  gestionnaire text not null,
  sgo_directe boolean default true not null,
  distributeurs text[] default '{}'::text[] not null,
  confirme boolean default false not null,
  note text,
  modifie_le timestamp with time zone default now() not null,
  modifie_par text,
  constraint gestionnaires_acces_pkey PRIMARY KEY (gestionnaire)
);
create table public.indices (
  date date not null,
  code text not null,
  cloture numeric,
  variation numeric,
  constraint indices_pkey PRIMARY KEY (date, code)
);
create table public.messages_contact (
  id bigint generated always as identity not null,
  cree_le timestamp with time zone default now() not null,
  type text not null,
  theme text,
  sujet text,
  nom text,
  coordonnee text,
  message text not null,
  ecran text,
  version text,
  appareil text,
  depuis text,
  user_id uuid,
  statut text default 'nouveau'::text not null,
  note text,
  traite_le timestamp with time zone,
  alerte_le timestamp with time zone,
  ip_empreinte text,
  constraint messages_contact_pkey PRIMARY KEY (id),
  constraint messages_contact_appareil_check CHECK ((length(appareil) <= 200)),
  constraint messages_contact_coordonnee_check CHECK ((length(coordonnee) <= 120)),
  constraint messages_contact_depuis_check CHECK ((depuis = ANY (ARRAY['vitrine'::text, 'connexion'::text, 'application'::text]))),
  constraint messages_contact_ecran_check CHECK ((length(ecran) <= 80)),
  constraint messages_contact_ip_empreinte_check CHECK ((length(ip_empreinte) <= 64)),
  constraint messages_contact_message_check CHECK (((length(message) >= 1) AND (length(message) <= 3000))),
  constraint messages_contact_nom_check CHECK ((length(nom) <= 80)),
  constraint messages_contact_note_check CHECK ((length(note) <= 1000)),
  constraint messages_contact_statut_check CHECK ((statut = ANY (ARRAY['nouveau'::text, 'en_cours'::text, 'traite'::text]))),
  constraint messages_contact_sujet_check CHECK ((length(sujet) <= 120)),
  constraint messages_contact_theme_check CHECK ((length(theme) <= 40)),
  constraint messages_contact_type_check CHECK ((type = ANY (ARRAY['contact'::text, 'probleme'::text, 'idee'::text, 'avis_rapide'::text]))),
  constraint messages_contact_version_check CHECK ((length(version) <= 40))
);
create table public.notations_agences (
  code text not null,
  nom text,
  agence text,
  periode text,
  date_notation date,
  long_terme text,
  court_terme text,
  perspective text,
  url text,
  expiration text,
  nb_notations integer default 0 not null,
  ancienne boolean default false not null,
  maj timestamp with time zone default now() not null,
  constraint notations_agences_pkey PRIMARY KEY (code)
);
create table public.obligations_analyse (
  date date not null,
  code text not null,
  nom text,
  categorie text,
  emetteur text,
  prix numeric,
  cours numeric,
  coupon_couru numeric,
  taux_coupon numeric,
  rendement_actuariel numeric,
  duration numeric,
  echeance date,
  score numeric,
  decision text,
  raisons text,
  constraint obligations_analyse_pkey PRIMARY KEY (date, code)
);
create table public.opcvm_analyse (
  date date not null,
  code text not null,
  nom text,
  gestionnaire text,
  classe text,
  vl numeric,
  date_vl date,
  volatilite numeric,
  sharpe numeric,
  rendement_attendu numeric,
  score numeric,
  decision text,
  raisons text,
  historique_annuel jsonb,
  constraint opcvm_analyse_pkey PRIMARY KEY (date, code)
);
create table public.operations (
  id bigint generated always as identity not null,
  user_id uuid default auth.uid() not null,
  date date not null,
  type text not null,
  ticker text,
  quantite numeric,
  prix numeric,
  frais numeric,
  montant numeric,
  note text,
  cree_le timestamp with time zone default now() not null,
  constraint operations_pkey PRIMARY KEY (id),
  constraint operations_type_check CHECK ((type = ANY (ARRAY['DEPOT'::text, 'RETRAIT'::text, 'ACHAT'::text, 'VENTE'::text, 'DIVIDENDE'::text, 'FRAIS'::text, 'SOLDE'::text])))
);
create table public.parametres_moteur (
  cle text not null,
  valeur jsonb not null,
  modifie_le timestamp with time zone default now() not null,
  modifie_par text,
  constraint parametres_moteur_pkey PRIMARY KEY (cle)
);
create table public.parrainages (
  filleul uuid not null,
  parrain uuid not null,
  cree_le timestamp with time zone default now() not null,
  recompense_le timestamp with time zone,
  constraint parrainages_pkey PRIMARY KEY (filleul)
);
create table public.permissions (
  code text not null,
  module text not null,
  libelle text not null,
  ordre integer default 0 not null,
  constraint permissions_pkey PRIMARY KEY (code)
);
create table public.profils (
  id uuid not null,
  email text,
  budget numeric default 1000000 not null,
  profil text default 'equilibre'::text not null,
  recevoir_email boolean default true not null,
  cree_le timestamp with time zone default now() not null,
  modifie_le timestamp with time zone default now() not null,
  suspendu boolean default false not null,
  cgu_version integer,
  cgu_acceptee_le timestamp with time zone,
  budget_mode text default 'manuel'::text not null,
  felicitations boolean default true not null,
  fetes text[],
  mes_sgi text[] default '{}'::text[] not null,
  souscription_sgo boolean default false not null,
  choix_fcp text default 'accessibles'::text not null,
  choix_obligations text default 'toutes'::text not null,
  choix_actions boolean default true not null,
  prenom text,
  nom text,
  pays text,
  telephone text,
  questionnaire jsonb,
  onboarding_etape integer default 0 not null,
  onboarding_fini_le timestamp with time zone,
  tutoriel jsonb default '{}'::jsonb not null,
  avatar text,
  pays_cache boolean default false not null,
  constraint profils_pkey PRIMARY KEY (id),
  constraint profils_avatar_check CHECK (((avatar IS NULL) OR ((length(avatar) < 150000) AND (avatar ~~ 'data:image/%'::text)))),
  constraint profils_budget_check CHECK ((budget >= (0)::numeric)),
  constraint profils_budget_mode_check CHECK ((budget_mode = ANY (ARRAY['manuel'::text, 'auto'::text]))),
  constraint profils_choix_fcp_check CHECK ((choix_fcp = ANY (ARRAY['accessibles'::text, 'tous'::text, 'aucun'::text]))),
  constraint profils_choix_obligations_check CHECK ((choix_obligations = ANY (ARRAY['toutes'::text, 'publiques'::text, 'aucune'::text]))),
  constraint profils_mes_sgi_check CHECK ((cardinality(mes_sgi) <= 10)),
  constraint profils_nom_check CHECK (((nom IS NULL) OR ((length(TRIM(BOTH FROM nom)) >= 1) AND (length(TRIM(BOTH FROM nom)) <= 80)))),
  constraint profils_onboarding_etape_check CHECK (((onboarding_etape >= 0) AND (onboarding_etape <= 5))),
  constraint profils_pays_check CHECK (((pays IS NULL) OR (pays ~ '^[A-Z]{2}$'::text))),
  constraint profils_prenom_check CHECK (((prenom IS NULL) OR ((length(TRIM(BOTH FROM prenom)) >= 1) AND (length(TRIM(BOTH FROM prenom)) <= 60)))),
  constraint profils_profil_check CHECK ((profil = ANY (ARRAY['prudent'::text, 'equilibre'::text, 'dynamique'::text]))),
  constraint profils_questionnaire_check CHECK (((questionnaire IS NULL) OR ((jsonb_typeof(questionnaire) = 'object'::text) AND (length((questionnaire)::text) <= 2000)))),
  constraint profils_telephone_check CHECK (((telephone IS NULL) OR (telephone ~ '^\+[1-9][0-9]{6,14}$'::text))),
  constraint profils_tutoriel_check CHECK (((jsonb_typeof(tutoriel) = 'object'::text) AND (length((tutoriel)::text) <= 2000)))
);
create table public.propositions (
  user_id uuid not null,
  date date not null,
  contenu jsonb not null,
  cree_le timestamp with time zone default now() not null,
  constraint propositions_pkey PRIMARY KEY (user_id, date)
);
create table public.propositions_ia (
  id bigint generated always as identity not null,
  code text not null,
  exercice integer not null,
  postes jsonb default '{}'::jsonb not null,
  controles jsonb default '{}'::jsonb not null,
  unite text,
  remarques text,
  modele text,
  cout_usd numeric default 0 not null,
  document text,
  statut text default 'a_valider'::text not null,
  cree_le timestamp with time zone default now() not null,
  traite_le timestamp with time zone,
  traite_par uuid,
  note text,
  liasse jsonb,
  constraint propositions_ia_pkey PRIMARY KEY (id),
  constraint propositions_ia_statut_check CHECK ((statut = ANY (ARRAY['a_valider'::text, 'validee'::text, 'rejetee'::text])))
);
create table public.push_abonnements (
  endpoint text not null,
  user_id uuid default auth.uid() not null,
  p256dh text not null,
  auth text not null,
  appareil text,
  actif boolean default true not null,
  cree_le timestamp with time zone default now() not null,
  constraint push_abonnements_pkey PRIMARY KEY (endpoint)
);
create table public.quotas_formules (
  formule text not null,
  questions integer not null,
  questions_debut integer default 0 not null,
  approfondies integer default 0 not null,
  pages integer not null,
  maj_le timestamp with time zone default now() not null,
  constraint quotas_formules_pkey PRIMARY KEY (formule),
  constraint quotas_formules_approfondies_check CHECK ((approfondies >= 0)),
  constraint quotas_formules_formule_check CHECK ((formule = ANY (ARRAY['decouverte'::text, 'essentiel'::text, 'investisseur'::text]))),
  constraint quotas_formules_pages_check CHECK ((pages >= 0)),
  constraint quotas_formules_questions_check CHECK ((questions >= 0)),
  constraint quotas_formules_questions_debut_check CHECK ((questions_debut >= 0))
);
create table public.rappels (
  user_id uuid default auth.uid() not null,
  push boolean default false not null,
  whatsapp boolean default false not null,
  whatsapp_le timestamp with time zone,
  heure time without time zone default '20:00:00'::time without time zone not null,
  fuseau_min integer default 0 not null,
  epargne boolean default true not null,
  dernier_envoi date,
  modifie_le timestamp with time zone default now() not null,
  bilan_hebdo boolean default true not null,
  badge boolean default true not null,
  dernier_bilan date,
  bilan_mensuel boolean default true not null,
  dernier_bilan_mois text,
  constraint rappels_pkey PRIMARY KEY (user_id),
  constraint rappels_dernier_bilan_mois_check CHECK ((dernier_bilan_mois ~ '^\d{4}-\d{2}$'::text)),
  constraint rappels_fuseau_min_check CHECK (((fuseau_min >= '-720'::integer) AND (fuseau_min <= 840)))
);
create table public.rescan_demandes (
  id bigint generated always as identity not null,
  code text not null,
  exercice integer not null,
  statut text default 'en_attente'::text not null,
  resultat text,
  demande_par uuid,
  cree_le timestamp with time zone default now() not null,
  traite_le timestamp with time zone,
  url text,
  mode text default 'standard'::text not null,
  constraint rescan_demandes_pkey PRIMARY KEY (id),
  constraint rescan_demandes_mode_check CHECK ((mode = ANY (ARRAY['standard'::text, 'ia'::text]))),
  constraint rescan_demandes_statut_check CHECK ((statut = ANY (ARRAY['en_attente'::text, 'traitee'::text])))
);
create table public.resumes_notations (
  id bigint generated always as identity not null,
  code text not null,
  agence text not null,
  periode text not null,
  plus jsonb default '[]'::jsonb not null,
  moins jsonb default '[]'::jsonb not null,
  lu jsonb,
  url text,
  modele text,
  cout_usd numeric default 0 not null,
  statut text default 'a_valider'::text not null,
  cree_le timestamp with time zone default now() not null,
  valide_le timestamp with time zone,
  valide_par uuid,
  note text,
  constraint resumes_notations_code_agence_periode_key UNIQUE (code, agence, periode),
  constraint resumes_notations_pkey PRIMARY KEY (id),
  constraint resumes_notations_statut_check CHECK ((statut = ANY (ARRAY['a_valider'::text, 'valide'::text, 'rejete'::text])))
);
create table public.role_permissions (
  role text not null,
  permission text not null,
  constraint role_permissions_pkey PRIMARY KEY (role, permission)
);
create table public.roles (
  code text not null,
  libelle text not null,
  description text,
  ordre integer default 0 not null,
  constraint roles_pkey PRIMARY KEY (code)
);
create table public.seances (
  date date not null,
  publie_le timestamp with time zone default now() not null,
  modele_valide boolean,
  nb_actions integer,
  nb_obligations integer,
  nb_opcvm integer,
  constraint seances_pkey PRIMARY KEY (date)
);
create table public.sgi (
  nom text not null,
  actif boolean default true not null,
  modifie_le timestamp with time zone default now() not null,
  modifie_par text,
  pays text,
  constraint sgi_pkey PRIMARY KEY (nom),
  constraint sgi_nom_check CHECK (((length(TRIM(BOTH FROM nom)) >= 2) AND (length(TRIM(BOTH FROM nom)) <= 80))),
  constraint sgi_pays_check CHECK (((pays IS NULL) OR (pays ~ '^[A-Z]{2}$'::text)))
);
create table public.tarifs (
  objet text not null,
  libelle text not null,
  prix integer not null,
  duree_mois integer default 0 not null,
  credit_questions integer default 0 not null,
  credit_pages integer default 0 not null,
  actif boolean default true not null,
  ordre integer default 0 not null,
  maj_le timestamp with time zone default now() not null,
  constraint tarifs_pkey PRIMARY KEY (objet),
  constraint tarifs_credit_pages_check CHECK ((credit_pages >= 0)),
  constraint tarifs_credit_questions_check CHECK ((credit_questions >= 0)),
  constraint tarifs_duree_mois_check CHECK (((duree_mois >= 0) AND (duree_mois <= 36))),
  constraint tarifs_prix_check CHECK ((prix >= 0))
);
create table public.traitements (
  id bigint generated always as identity not null,
  debut timestamp with time zone default now() not null,
  fin timestamp with time zone,
  statut text not null,
  declencheur text,
  seance date,
  details jsonb,
  demande_par text,
  constraint traitements_pkey PRIMARY KEY (id),
  constraint traitements_statut_check CHECK ((statut = ANY (ARRAY['demande'::text, 'en_cours'::text, 'succes'::text, 'echec'::text])))
);
create table public.tutoriel_evenements (
  id bigint generated always as identity not null,
  user_id uuid default auth.uid() not null,
  quand timestamp with time zone default now() not null,
  evenement text not null,
  etape text,
  constraint tutoriel_evenements_pkey PRIMARY KEY (id),
  constraint tutoriel_evenements_etape_check CHECK (((etape IS NULL) OR (length(etape) <= 30))),
  constraint tutoriel_evenements_evenement_check CHECK ((evenement = ANY (ARRAY['visite_proposee'::text, 'visite_commencee'::text, 'visite_etape'::text, 'visite_terminee'::text, 'visite_passee'::text, 'visite_plus_tard'::text, 'visite_relancee'::text, 'pas_guide'::text, 'pas_termine'::text, 'liste_masquee'::text, 'liste_terminee'::text, 'astuce_vue'::text])))
);
create table public.usage_mensuel (
  user_id uuid not null,
  mois text not null,
  questions integer default 0 not null,
  approfondies integer default 0 not null,
  pages integer default 0 not null,
  constraint usage_mensuel_pkey PRIMARY KEY (user_id, mois)
);
create table public.user_roles (
  user_id uuid not null,
  role text not null,
  accorde_par uuid,
  accorde_le timestamp with time zone default now() not null,
  expire_le timestamp with time zone,
  constraint user_roles_pkey PRIMARY KEY (user_id, role)
);

-- ===== copie_prod_02_cles_index =====
set search_path = public, extensions;
alter table public.coffre_plans add constraint coffre_plans_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.tutoriel_evenements add constraint tutoriel_evenements_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.actions_analyse add constraint actions_analyse_date_fkey FOREIGN KEY (date) REFERENCES public.seances(date) ON DELETE CASCADE;
alter table public.obligations_analyse add constraint obligations_analyse_date_fkey FOREIGN KEY (date) REFERENCES public.seances(date) ON DELETE CASCADE;
alter table public.opcvm_analyse add constraint opcvm_analyse_date_fkey FOREIGN KEY (date) REFERENCES public.seances(date) ON DELETE CASCADE;
alter table public.cibles_profil add constraint cibles_profil_date_fkey FOREIGN KEY (date) REFERENCES public.seances(date) ON DELETE CASCADE;
alter table public.profils add constraint profils_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.operations add constraint operations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.propositions add constraint propositions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.role_permissions add constraint role_permissions_role_fkey FOREIGN KEY (role) REFERENCES public.roles(code) ON DELETE CASCADE;
alter table public.role_permissions add constraint role_permissions_permission_fkey FOREIGN KEY (permission) REFERENCES public.permissions(code) ON DELETE CASCADE;
alter table public.user_roles add constraint user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.user_roles add constraint user_roles_role_fkey FOREIGN KEY (role) REFERENCES public.roles(code) ON DELETE RESTRICT;
alter table public.user_roles add constraint user_roles_accorde_par_fkey FOREIGN KEY (accorde_par) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.coffre_mouvements add constraint coffre_mouvements_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.avis add constraint avis_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.avis_demandes add constraint avis_demandes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.rappels add constraint rappels_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.push_abonnements add constraint push_abonnements_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.cercles add constraint cercles_createur_fkey FOREIGN KEY (createur) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.cercle_membres add constraint cercle_membres_cercle_id_fkey FOREIGN KEY (cercle_id) REFERENCES public.cercles(id) ON DELETE CASCADE;
alter table public.cercle_membres add constraint cercle_membres_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.epargne_publique add constraint epargne_publique_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.abonnements add constraint abonnements_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.usage_mensuel add constraint usage_mensuel_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.credits add constraint credits_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.parrainages add constraint parrainages_filleul_fkey FOREIGN KEY (filleul) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.parrainages add constraint parrainages_parrain_fkey FOREIGN KEY (parrain) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.codes_parrain add constraint codes_parrain_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.abonnement_demandes add constraint abonnement_demandes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.cercle_demandes add constraint cercle_demandes_cercle_id_fkey FOREIGN KEY (cercle_id) REFERENCES public.cercles(id) ON DELETE CASCADE;
alter table public.cercle_demandes add constraint cercle_demandes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.cercle_signalements add constraint cercle_signalements_cercle_id_fkey FOREIGN KEY (cercle_id) REFERENCES public.cercles(id) ON DELETE CASCADE;
alter table public.cercle_signalements add constraint cercle_signalements_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.anomalies_donnees add constraint anomalies_donnees_traite_par_fkey FOREIGN KEY (traite_par) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.corrections_financieres add constraint corrections_financieres_auteur_fkey FOREIGN KEY (auteur) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.corrections_dividendes add constraint corrections_dividendes_auteur_fkey FOREIGN KEY (auteur) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.rescan_demandes add constraint rescan_demandes_demande_par_fkey FOREIGN KEY (demande_par) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.propositions_ia add constraint propositions_ia_traite_par_fkey FOREIGN KEY (traite_par) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.resumes_notations add constraint resumes_notations_valide_par_fkey FOREIGN KEY (valide_par) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.budget_profils add constraint budget_profils_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.budget_mouvements add constraint budget_mouvements_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.budget_projets add constraint budget_projets_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.cercle_encouragements add constraint cercle_encouragements_cercle_id_fkey FOREIGN KEY (cercle_id) REFERENCES public.cercles(id) ON DELETE CASCADE;
alter table public.cercle_encouragements add constraint cercle_encouragements_de_fkey FOREIGN KEY (de) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.messages_contact add constraint messages_contact_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.bafibot_messages add constraint bafibot_messages_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.bafibot_etat add constraint bafibot_etat_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.budget_lectures add constraint budget_lectures_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE UNIQUE INDEX cercle_demandes_unique_attente ON public.cercle_demandes USING btree (cercle_id, user_id) WHERE (statut = 'en_attente'::text);
CREATE INDEX cercle_demandes_user ON public.cercle_demandes USING btree (user_id, statut);
CREATE INDEX budget_mouvements_user_date ON public.budget_mouvements USING btree (user_id, date DESC);
CREATE INDEX traitements_debut ON public.traitements USING btree (debut DESC);
CREATE INDEX coffre_mouvements_user_date ON public.coffre_mouvements USING btree (user_id, date DESC);
CREATE INDEX avis_demandes_decl ON public.avis_demandes USING btree (declencheur, reponse);
CREATE INDEX messages_contact_statut ON public.messages_contact USING btree (statut, cree_le DESC);
CREATE INDEX messages_contact_alerte ON public.messages_contact USING btree (cree_le) WHERE (alerte_le IS NULL);
CREATE INDEX messages_contact_ip ON public.messages_contact USING btree (ip_empreinte, cree_le DESC);
CREATE INDEX budget_lectures_user_date ON public.budget_lectures USING btree (user_id, cree_le DESC);
CREATE INDEX operations_user_date ON public.operations USING btree (user_id, date);
CREATE INDEX anomalies_ouvertes ON public.anomalies_donnees USING btree (domaine, statut);
CREATE UNIQUE INDEX corrections_fin_actives ON public.corrections_financieres USING btree (code, exercice, poste) WHERE actif;
CREATE UNIQUE INDEX corrections_div_actives ON public.corrections_dividendes USING btree (code, exercice) WHERE actif;
CREATE UNIQUE INDEX rescan_unique_attente_mode ON public.rescan_demandes USING btree (code, exercice, mode) WHERE (statut = 'en_attente'::text);
CREATE INDEX bafibot_messages_user_id_idx ON public.bafibot_messages USING btree (user_id, id DESC);
CREATE INDEX audit_log_quand ON public.audit_log USING btree (quand DESC);
CREATE INDEX tutoriel_evenements_user ON public.tutoriel_evenements USING btree (user_id, evenement);
CREATE INDEX tutoriel_evenements_quand ON public.tutoriel_evenements USING btree (quand DESC);
CREATE INDEX avis_statut ON public.avis USING btree (statut, note);
CREATE INDEX push_abonnements_user ON public.push_abonnements USING btree (user_id) WHERE actif;
CREATE INDEX budget_projets_user ON public.budget_projets USING btree (user_id, ordre, id);
CREATE INDEX cercle_membres_user ON public.cercle_membres USING btree (user_id);

-- ===== copie_prod_03_fonctions_a =====
set check_function_bodies = off;
CREATE OR REPLACE FUNCTION public._arrondi_vitrine(n numeric)
 RETURNS numeric
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  select case
    when n is null or n <= 0 then 0
    when n < 1000 then floor(n / 10) * 10
    when n < 10000 then floor(n / 100) * 100
    when n < 10000000 then floor(n / 100000) * 100000          -- montants : à 100 000 F près
    else floor(n / 1000000) * 1000000 end;                    -- au-delà de 10 millions : au million près
$function$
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
    seuil := coalesce((select (valeur #>> '{}')::integer from public.parametres_moteur where cle = 'seuil_chiffres_publics'), 100);
  exception when others then seuil := 100;
  end;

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

    r := jsonb_build_object(
      'seuil_atteint', true,
      'epargnants_actifs', public._arrondi_vitrine(actifs),
      'cercles_actifs', case when cercles_actifs >= 5 then public._arrondi_vitrine(cercles_actifs) else null end,
      'total_epargne', public._arrondi_vitrine(epargne),
      'total_investi', public._arrondi_vitrine(investi),
      'versements_semaine', public._arrondi_vitrine(versements_semaine),
      'regularite_sur_10', case when regul is null then null else round(regul * 10) end);
  end if;

  insert into public.chiffres_communaute (id, donnees, calcule_le) values (1, r, now())
  on conflict (id) do update set donnees = excluded.donnees, calcule_le = excluded.calcule_le;
  return r;
end;
$function$
;
CREATE OR REPLACE FUNCTION public._capacite_cercle(p_cercle uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case public.formule_effective(c.createur)
           when 'investisseur' then case when c.public then 50 else 30 end
           when 'essentiel'    then case when c.public then 30 else 20 end
           else 12 end
  from public.cercles c where c.id = p_cercle;
$function$
;
CREATE OR REPLACE FUNCTION public._demandes_max(p_user uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case public.formule_effective(p_user) when 'investisseur' then 5 when 'essentiel' then 3 else 1 end;
$function$
;
CREATE OR REPLACE FUNCTION public._detecter_fractionnements()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n integer;
begin
  insert into public.fractionnements (ticker, date, facteur, source, motif)
  select code, date, f, 'base', 'détecté dans l''historique des cours publiés'
  from (select code, date, round(prev / cours) as f, prev / cours as r
        from (select code, date, cours, lag(cours) over (partition by code order by date) as prev from public.actions_analyse where cours > 0) x
        where prev > 0 and prev / cours >= 1.9) y
  where f in (2, 3, 4, 5, 10, 20, 25, 50, 100) and abs(r / f - 1) < 0.12
  on conflict (ticker, date) do nothing;
  get diagnostics n = row_count;
  return n;
end; $function$
;
CREATE OR REPLACE FUNCTION public._email_visible(p_email text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case when p_email is null or public.has_permission('users.read_pii') then p_email
              else left(split_part(p_email, '@', 1), 2) || '•••@' || split_part(p_email, '@', 2) end;
$function$
;
CREATE OR REPLACE FUNCTION public._epargne_solde()
 RETURNS numeric
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ select coalesce(sum(case when type = 'VERSEMENT' then montant else -montant end), 0)
      from public.coffre_mouvements where user_id = auth.uid(); $function$
;
CREATE OR REPLACE FUNCTION public._exiger(p text)
 RETURNS void
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null or not public.has_permission(p) then
    raise exception 'Accès refusé : permission % requise', p using errcode = '42501';
  end if;
  if not public.mfa_ok() then
    raise exception 'Double authentification requise pour l''administration' using errcode = '42501';
  end if;
end;
$function$
;
CREATE OR REPLACE FUNCTION public._facteur_fract(p_ticker text, p_date date)
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(exp(sum(ln(f.facteur))), 1)::numeric
  from public.fractionnements f where f.ticker = p_ticker and f.date > p_date;
$function$
;
CREATE OR REPLACE FUNCTION public._jeton_relance()
 RETURNS text
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare t text;
begin
  if to_regclass('vault.decrypted_secrets') is null then return null; end if;
  execute 'select decrypted_secret from vault.decrypted_secrets where name = ''github_dispatch_token'' limit 1' into t;
  return nullif(trim(t), '');
end;
$function$
;
CREATE OR REPLACE FUNCTION public._journaliser(p_action text, p_cible text, p_details jsonb, p_motif text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  insert into public.audit_log (acteur, acteur_email, action, cible, details, motif)
  select auth.uid(), (select email from auth.users where id = auth.uid()), p_action, p_cible, p_details, nullif(trim(p_motif), '');
$function$
;
CREATE OR REPLACE FUNCTION public._limite_appartenance(p_user uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select case public.formule_effective(p_user) when 'investisseur' then null when 'essentiel' then 5 else 1 end;
$function$
;
CREATE OR REPLACE FUNCTION public._limite_cercles()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if public.formule_effective(new.user_id) = 'decouverte'
     and (select count(*) from public.cercle_membres m where m.user_id = new.user_id) >= 1 then
    raise exception 'La formule Découverte permet un cercle : passez à Essentiel pour en rejoindre d''autres' using errcode = '22023';
  end if;
  return new;
end; $function$
;
CREATE OR REPLACE FUNCTION public._limite_projets()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if public.formule_effective(new.user_id) = 'decouverte'
     and (select count(*) from public.budget_projets p where p.user_id = new.user_id and p.realise_le is null) >= 2 then
    raise exception 'Avec la formule Découverte, 2 projets à la fois. Projets illimités avec Essentiel.' using errcode = 'P0001';
  end if;
  return new;
end; $function$
;
CREATE OR REPLACE FUNCTION public._moi_email()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ select email from auth.users where id = auth.uid(); $function$
;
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
  {"cle": "mode_recommandation", "libelle": "Mode des portefeuilles", "unite": "", "type": "choix",
   "defaut": "proposition", "options": [
     {"valeur": "proposition", "libelle": "Proposition : l''application propose un portefeuille"},
     {"valeur": "simulation", "libelle": "Simulation : l''utilisateur fixe ses règles, l''outil calcule"}],
   "aide": "Bascule de prudence réglementaire. En simulation, l''application et l''e-mail du soir présentent un calcul fait à partir des réglages de l''utilisateur, jamais une recommandation. Effet immédiat dans l''application, au prochain traitement pour l''e-mail."}
]'::jsonb; $function$
;
CREATE OR REPLACE FUNCTION public._prix_demande()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  select t.prix into new.montant from public.tarifs t where t.objet = new.objet and t.actif;
  if new.montant is null then raise exception 'Cette offre n''est plus proposée' using errcode = '22023'; end if;
  return new;
end; $function$
;
CREATE OR REPLACE FUNCTION public._pseudo(p_user uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(nullif(trim(p.prenom), ''), 'Membre') || coalesce(' ' || upper(left(nullif(trim(p.nom), ''), 1)) || '.', '')
  from public.profils p where p.id = p_user;
$function$
;
CREATE OR REPLACE FUNCTION public._pseudo_moi()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(nullif(trim(p.prenom), ''), 'Membre') || coalesce(' ' || upper(left(nullif(trim(p.nom), ''), 1)) || '.', '')
  from public.profils p where p.id = auth.uid();
$function$
;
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
CREATE OR REPLACE FUNCTION public.admin_abonnement(p_user uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.abonnements; f text; u public.usage_mensuel; c public.credits;
begin
  perform public._exiger('abonnements.manage');
  select * into a from public.abonnements where user_id = p_user;
  f := public.formule_effective(p_user);
  select * into u from public.usage_mensuel where user_id = p_user and mois = to_char(now(), 'YYYY-MM');
  select * into c from public.credits where user_id = p_user and (expire_le is null or expire_le > now());
  return jsonb_build_object('user_id', p_user, 'email', (select email from auth.users where id = p_user),
    'formule', f, 'souscrite', coalesce(a.formule, 'decouverte'), 'fin', a.fin, 'essai', coalesce(a.essai, false), 'source', a.source,
    'quotas', public._quotas(f, p_user),
    'usage', jsonb_build_object('questions', coalesce(u.questions, 0), 'approfondies', coalesce(u.approfondies, 0), 'pages', coalesce(u.pages, 0)),
    'credits', jsonb_build_object('questions', coalesce(c.questions, 0), 'pages', coalesce(c.pages, 0), 'expire_le', c.expire_le),
    'parrain', (select pu.email from public.parrainages p join auth.users pu on pu.id = p.parrain where p.filleul = p_user),
    'filleuls', (select count(*) from public.parrainages p where p.parrain = p_user),
    'demandes', coalesce((select jsonb_agg(jsonb_build_object('objet', d.objet, 'montant', d.montant, 'statut', d.statut, 'moyen', d.moyen,
                   'reference', d.reference, 'cree_le', d.cree_le, 'traite_le', d.traite_le) order by d.cree_le desc)
                 from (select * from public.abonnement_demandes x where x.user_id = p_user order by x.cree_le desc limit 10) d), '[]'::jsonb));
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_abonnements()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('abonnements.manage');
  return jsonb_build_object(
    'repartition', (select jsonb_object_agg(f, n) from (select public.formule_effective(u.id) f, count(*) n from auth.users u group by 1) x),
    'essais', (select count(*) from public.abonnements where essai and fin > now()),
    'demandes', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'user_id', d.user_id, 'email', u.email, 'objet', d.objet, 'moyen', d.moyen, 'montant', d.montant,
                   'reference', d.reference, 'cree_le', d.cree_le) order by d.cree_le)
                 from public.abonnement_demandes d join auth.users u on u.id = d.user_id where d.statut = 'en_attente'), '[]'::jsonb));
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_abonnes()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('abonnements.manage');
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', a.user_id, 'email', u.email, 'formule', a.formule,
            'effective', public.formule_effective(a.user_id), 'fin', a.fin, 'essai', a.essai, 'source', a.source) order by a.fin desc nulls last)
          from public.abonnements a join auth.users u on u.id = a.user_id
          where a.formule <> 'decouverte' and (a.fin is null or a.fin > now() - interval '30 days')), '[]'::jsonb);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_annonces()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('comms.manage');
  return coalesce((select jsonb_agg(to_jsonb(a) || jsonb_build_object('en_cours',
                     a.actif and a.debut <= now() and (a.fin is null or a.fin > now())) order by a.cree_le desc)
                   from (select * from public.annonces order by cree_le desc limit 30) a), '[]'::jsonb);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_annuler_relecture(p_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.corriger');
  delete from public.rescan_demandes where id = p_id and statut = 'en_attente';
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_anomalies(p_domaine text, p_statut text DEFAULT 'ouverte'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.read');
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'code', a.code, 'champ', a.champ, 'valeur', a.valeur, 'detail', a.detail,
           'gravite', a.gravite, 'ref', a.ref, 'statut', a.statut, 'detecte_le', a.detecte_le, 'traite_le', a.traite_le, 'note', a.note,
           'par', (select u.email from auth.users u where u.id = a.traite_par))
         order by case a.gravite when 'haute' then 1 when 'moyenne' then 2 else 3 end, a.code, a.detecte_le desc)
    from public.anomalies_donnees a where a.domaine = p_domaine and (p_statut = 'toutes' or a.statut = p_statut)), '[]'::jsonb);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_attribuer_role(p_email text, p_role text, p_expire timestamp with time zone, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare cible uuid;
begin
  perform public._exiger('roles.assign');
  select id into cible from auth.users where lower(email) = lower(trim(p_email));
  if cible is null then
    raise exception 'Aucun compte avec cette adresse : la personne doit se connecter une fois à l''application' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.roles where code = p_role) then
    raise exception 'Rôle inconnu : %', p_role using errcode = '22023';
  end if;
  insert into public.user_roles (user_id, role, accorde_par, expire_le) values (cible, p_role, auth.uid(), p_expire)
  on conflict (user_id, role) do update set accorde_par = excluded.accorde_par, accorde_le = now(), expire_le = excluded.expire_le;
  perform public._journaliser('roles.assign', p_email, jsonb_build_object('role', p_role, 'expire_le', p_expire), p_motif);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_audit(p_limite integer DEFAULT 200)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('audit.read');
  return coalesce((select jsonb_agg(to_jsonb(a) order by a.quand desc)
                   from (select * from public.audit_log order by quand desc limit least(greatest(p_limite, 1), 2000)) a), '[]'::jsonb);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_avis(p_statut text DEFAULT 'en_attente'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('avis.moderate');
  return jsonb_build_object(
    'stats', (select jsonb_build_object(
                'nombre', count(*), 'moyenne', round(avg(note)::numeric, 2),
                'en_attente', count(*) filter (where statut = 'en_attente'),
                'publies', count(*) filter (where statut = 'publie'),
                'repartition', jsonb_build_array(count(*) filter (where note = 1), count(*) filter (where note = 2),
                  count(*) filter (where note = 3), count(*) filter (where note = 4), count(*) filter (where note = 5)),
                -- recommandation : promoteurs (9-10), passifs (7-8), détracteurs (0-6) ; indice = % promoteurs − % détracteurs
                'reco_reponses', count(recommandation),
                'reco_promoteurs', count(*) filter (where recommandation >= 9),
                'reco_passifs', count(*) filter (where recommandation between 7 and 8),
                'reco_detracteurs', count(*) filter (where recommandation <= 6),
                'reco_indice', case when count(recommandation) > 0 then round(100.0 * (count(*) filter (where recommandation >= 9)
                                 - count(*) filter (where recommandation <= 6)) / count(recommandation)) end)
              from public.avis),
    'declencheurs', coalesce((select jsonb_agg(jsonb_build_object('declencheur', d.declencheur, 'proposees', d.proposees,
                        'donnees', d.donnees, 'plus_tard', d.plus_tard, 'jamais', d.jamais, 'note', d.note) order by d.proposees desc)
                      from (select declencheur,
                              count(*) filter (where reponse = 'proposee') proposees,
                              count(*) filter (where reponse = 'donnee') donnees,
                              count(*) filter (where reponse = 'plus_tard') plus_tard,
                              count(*) filter (where reponse = 'jamais') jamais,
                              round(avg(note) filter (where reponse = 'donnee')::numeric, 2) note
                            from public.avis_demandes group by declencheur) d), '[]'::jsonb),
    'avis', coalesce((select jsonb_agg(jsonb_build_object('id', a.user_id, 'nom', a.nom_affiche, 'ville', a.ville, 'note', a.note,
                        'commentaire', a.commentaire, 'statut', a.statut, 'mis_en_avant', a.mis_en_avant, 'recommandation', a.recommandation,
                        'modifie_le', a.modifie_le, 'motif_refus', a.motif_refus) order by a.modifie_le desc)
                      from public.avis a
                      where case when p_statut = 'tous' then a.statut <> 'prive' else a.statut = coalesce(p_statut, 'en_attente') end),
                     '[]'::jsonb));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_budget_usage()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('dashboard.read');
  return jsonb_build_object(
    'profils', (select count(*) from public.budget_profils),
    'mode_simple', (select count(*) from public.budget_profils where mode = 'simple'),
    'actifs_7j', (select count(distinct user_id) from public.budget_mouvements where date >= current_date - 6));
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_cercles_publics()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('avis.moderate');
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'nom', c.nom, 'presentation', c.presentation, 'createur', u.email,
           'membres', (select count(*) from public.cercle_membres m where m.cercle_id = c.id), 'masque', c.masque,
           'signalements', (select count(*) from public.cercle_signalements s where s.cercle_id = c.id),
           'motifs', (select jsonb_agg(s.motif) from public.cercle_signalements s where s.cercle_id = c.id and s.motif is not null),
           'cree_le', c.cree_le)
         order by (select count(*) from public.cercle_signalements s where s.cercle_id = c.id) desc, c.cree_le desc)
    from public.cercles c join auth.users u on u.id = c.createur where c.public), '[]'::jsonb);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_corrections_historique()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.read');
  return coalesce((select jsonb_agg(x order by x->>'cree_le' desc) from (
      select jsonb_build_object('type', 'Poste financier', 'code', c.code, 'quoi', c.exercice || ' · ' || c.poste || ' : ' || coalesce(c.ancienne::text, '–') || ' → ' || c.valeur,
             'motif', c.motif, 'actif', c.actif, 'cree_le', c.cree_le, 'par', (select u.email from auth.users u where u.id = c.auteur)) x
      from public.corrections_financieres c
      union all
      select jsonb_build_object('type', 'Dividende', 'code', d.code, 'quoi', d.exercice || ' : ' || coalesce(d.montant::text, '–') || ' F' || coalesce(' · ex-date ' || d.ex_date, ''),
             'motif', d.motif, 'actif', d.actif, 'cree_le', d.cree_le, 'par', (select u.email from auth.users u where u.id = d.auteur))
      from public.corrections_dividendes d
      union all
      select jsonb_build_object('type', 'Relecture', 'code', r.code, 'quoi', 'exercice ' || r.exercice || ' · ' || coalesce(r.resultat, 'en attente du traitement du soir'),
             'motif', null, 'actif', r.statut = 'en_attente', 'cree_le', r.cree_le, 'par', (select u.email from auth.users u where u.id = r.demande_par))
      from public.rescan_demandes r
    ) y(x) limit 150), '[]'::jsonb);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_corriger(p_tableau text, p_date date, p_code text, p_champ text, p_valeur text, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  autorises constant jsonb := '{"actions_analyse": ["cours", "decision"],
                                "obligations_analyse": ["prix", "cours", "decision"],
                                "opcvm_analyse": ["vl", "decision"]}';
  decisions constant text[] := array['ACHAT FORT', 'ACHAT', 'CONSERVER', 'SURVEILLER', 'ALLÉGER', 'VENDRE', 'ÉVITER', 'ÉVITER (données)'];
  ancienne text;
  existe boolean;
  v text := trim(coalesce(p_valeur, ''));
begin
  perform public._exiger('market.correct');
  if not coalesce(autorises -> p_tableau ? p_champ, false) then
    raise exception 'Champ non modifiable : %.%', p_tableau, p_champ using errcode = '22023';
  end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif de la correction' using errcode = '22023';
  end if;
  if p_champ = 'decision' then
    if not v = any(decisions) then
      raise exception 'Décision inconnue : %', v using errcode = '22023';
    end if;
  elsif v !~ '^[0-9]+([.,][0-9]+)?$' or replace(v, ',', '.')::numeric <= 0 then
    raise exception 'Indiquez un nombre positif' using errcode = '22023';
  else
    v := replace(v, ',', '.');
  end if;
  execute format('select %I::text, true from public.%I where date = $1 and code = $2', p_champ, p_tableau)
    into ancienne, existe using p_date, p_code;
  if existe is null then raise exception 'Ligne introuvable : % du %', p_code, p_date using errcode = 'P0002'; end if;
  if p_champ = 'decision' then
    execute format('update public.%I set decision = $1 where date = $2 and code = $3', p_tableau) using v, p_date, p_code;
    update public.cibles_profil set decision = v where date = p_date and code = p_code;
  else
    execute format('update public.%I set %I = $1::numeric where date = $2 and code = $3', p_tableau, p_champ) using v, p_date, p_code;
    if p_champ in ('prix', 'vl') or (p_champ = 'cours' and p_tableau = 'actions_analyse') then
      update public.cibles_profil set prix = v::numeric where date = p_date and code = p_code;
    end if;
  end if;
  insert into public.corrections_marche (par, tableau, date, code, champ, ancienne, nouvelle, motif)
  values (public._moi_email(), p_tableau, p_date, p_code, p_champ, ancienne, v, trim(p_motif));
  perform public._journaliser('market.correct', p_code,
    jsonb_build_object('tableau', p_tableau, 'date', p_date, 'champ', p_champ, 'avant', ancienne, 'apres', v), p_motif);
end;
$function$
;

-- ===== copie_prod_04_fonctions_b =====
set check_function_bodies = off;
CREATE OR REPLACE FUNCTION public.admin_corriger_dividende(p_code text, p_exercice integer, p_montant numeric, p_ex_date date, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.corriger');
  if coalesce(trim(p_motif), '') = '' then raise exception 'Indiquez la source de la correction (avis de paiement, BRVM…)'; end if;
  update public.corrections_dividendes set actif = false where code = p_code and exercice = p_exercice and actif;
  insert into public.corrections_dividendes (code, exercice, montant, ex_date, motif, auteur) values (p_code, p_exercice, p_montant, p_ex_date, trim(p_motif), auth.uid());
  update public.anomalies_donnees set statut = 'corrigee', traite_le = now(), traite_par = auth.uid(), note = left('Corrigé : ' || trim(p_motif), 300)
  where domaine = 'dividendes' and code = p_code and statut = 'ouverte';
  perform public._journaliser('qualite.correction_dividende', p_code || ' ' || p_exercice, null, coalesce(p_montant::text, '') || ' · ' || p_motif);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_corriger_postes(p_code text, p_exercice integer, p_valeurs jsonb, p_motif text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare k text; v jsonb; n integer := 0;
begin
  perform public._exiger('qualite.corriger');
  if coalesce(trim(p_motif), '') = '' then raise exception 'Indiquez la source de la correction (rapport annuel, avis, page…)'; end if;
  for k, v in select * from jsonb_each(coalesce(p_valeurs, '{}'::jsonb)) loop
    update public.corrections_financieres set actif = false where code = p_code and exercice = p_exercice and poste = k and actif;
    if v is not null and v <> 'null'::jsonb and v::text <> '""' then
      insert into public.corrections_financieres (code, exercice, poste, valeur, ancienne, motif, auteur)
      values (p_code, p_exercice, k, (v #>> '{}')::numeric,
              (select e.valeur from public.etats_financiers e where e.code = p_code and e.exercice = p_exercice and e.poste = k), trim(p_motif), auth.uid());
      n := n + 1;
    end if;
  end loop;
  update public.anomalies_donnees set statut = 'corrigee', traite_le = now(), traite_par = auth.uid(), note = left('Corrigé : ' || trim(p_motif), 300)
  where domaine = 'financier' and code = p_code and statut = 'ouverte';
  perform public._journaliser('qualite.correction_financiere', p_code || ' ' || p_exercice, null, p_valeurs::text || ' · ' || p_motif);
  return n;
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_crediter(p_user uuid, p_questions integer, p_pages integer, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('abonnements.manage');
  if p_questions < 0 or p_pages < 0 or p_questions + p_pages = 0 or p_questions > 2000 or p_pages > 500 then raise exception 'Crédit invalide' using errcode = '22023'; end if;
  if coalesce(trim(p_motif), '') = '' then raise exception 'Le motif est obligatoire' using errcode = '22023'; end if;
  insert into public.credits (user_id, questions, pages, expire_le) values (p_user, p_questions, p_pages, now() + interval '3 months')
  on conflict (user_id) do update set questions = public.credits.questions + excluded.questions, pages = public.credits.pages + excluded.pages,
    expire_le = greatest(coalesce(public.credits.expire_le, now()), now()) + interval '3 months';
  perform public._journaliser('credits.offerts', p_user::text, null, format('%s questions, %s pages : %s', p_questions, p_pages, p_motif));
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_declarer_fractionnement(p_ticker text, p_date date, p_facteur numeric, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.corriger');
  if p_facteur is null or p_facteur <= 0 or p_facteur = 1 then raise exception 'Facteur invalide (ex. 10 : une action devient dix)'; end if;
  insert into public.fractionnements (ticker, date, facteur, source, motif) values (upper(trim(p_ticker)), p_date, p_facteur, 'console', trim(p_motif))
  on conflict (ticker, date) do update set facteur = excluded.facteur, source = 'console', motif = excluded.motif;
  update public.anomalies_donnees set statut = 'corrigee', traite_le = now(), traite_par = auth.uid(), note = 'Confirmé dans la console'
  where domaine = 'fractionnements' and code = upper(trim(p_ticker)) and statut = 'ouverte';
  perform public._journaliser('qualite.fractionnement', p_ticker || ' ' || p_date, null, p_facteur::text || ' · ' || coalesce(p_motif, ''));
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_definir_formule(p_user uuid, p_formule text, p_fin timestamp with time zone, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('abonnements.manage');
  if p_formule not in ('decouverte', 'essentiel', 'investisseur') then raise exception 'Formule inconnue' using errcode = '22023'; end if;
  if p_formule <> 'decouverte' and (p_fin is null or p_fin <= now()) then raise exception 'Indiquez une date de fin future' using errcode = '22023'; end if;
  if coalesce(trim(p_motif), '') = '' then raise exception 'Le motif est obligatoire' using errcode = '22023'; end if;
  insert into public.abonnements (user_id, formule, fin, essai, source, maj_le)
  values (p_user, p_formule, case when p_formule = 'decouverte' then null else p_fin end, false, 'console', now())
  on conflict (user_id) do update set formule = excluded.formule, fin = excluded.fin, essai = false, source = 'console', maj_le = now();
  perform public._journaliser('abonnement.modifie', p_user::text, null, format('%s jusqu''au %s : %s', p_formule, coalesce(to_char(p_fin, 'DD/MM/YYYY'), '–'), p_motif));
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_detecter_fractionnements()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.corriger');
  return public._detecter_fractionnements();
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_documents()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_cgu integer;
begin
  perform public._exiger('compliance.manage');
  select max(version) into v_cgu from public.documents_legaux where type = 'cgu';
  return jsonb_build_object(
    'documents', coalesce((select jsonb_agg(to_jsonb(d) order by d.type, d.version desc) from public.documents_legaux d), '[]'::jsonb),
    'cgu_version', v_cgu,
    'comptes', (select count(*) from public.profils where not suspendu),
    'acceptee', (select count(*) from public.profils where not suspendu and v_cgu is not null and cgu_version >= v_cgu));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_donnees(p_date date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d date;
begin
  perform public._exiger('market.read');
  d := coalesce(p_date, (select max(date) from public.seances));
  return jsonb_build_object(
    'date', d,
    'seances', coalesce((select jsonb_agg(to_jsonb(s) order by s.date desc) from (
                 select date, publie_le, nb_actions, nb_obligations, nb_opcvm, modele_valide
                 from public.seances order by date desc limit 30) s), '[]'::jsonb),
    'controles', jsonb_build_array(
      jsonb_build_object('libelle', 'Actions sans cours', 'grave', true,
        'codes', coalesce((select jsonb_agg(code order by code) from public.actions_analyse
                           where date = d and (cours is null or cours <= 0)), '[]'::jsonb)),
      jsonb_build_object('libelle', 'Variation hors fourchette BRVM (±7,5 %)', 'grave', true,
        'codes', coalesce((select jsonb_agg(code order by code) from public.actions_analyse
                           where date = d and abs(var_1j) > 0.0751), '[]'::jsonb)),
      jsonb_build_object('libelle', 'Actions sans historique de cours', 'grave', false,
        'codes', coalesce((select jsonb_agg(code order by code) from public.actions_analyse
                           where date = d and courbe is null), '[]'::jsonb)),
      jsonb_build_object('libelle', 'Obligations sans prix', 'grave', true,
        'codes', coalesce((select jsonb_agg(code order by code) from public.obligations_analyse
                           where date = d and (prix is null or prix <= 0)), '[]'::jsonb)),
      jsonb_build_object('libelle', 'OPCVM : valeur liquidative de plus de 30 jours', 'grave', false,
        'codes', coalesce((select jsonb_agg(code order by code) from public.opcvm_analyse
                           where date = d and (date_vl is null or date_vl < d - 30)), '[]'::jsonb)),
      jsonb_build_object('libelle', 'Indices BRVM absents pour la séance', 'grave', false,
        'codes', case when exists (select 1 from public.indices where date = d) then '[]'::jsonb else '["BRVM30","BRVMC"]'::jsonb end)),
    'actions', coalesce((select jsonb_agg(jsonb_build_object('code', code, 'nom', nom, 'cours', cours, 'var_1j', var_1j,
                           'decision', decision, 'score', score) order by code)
                         from public.actions_analyse where date = d), '[]'::jsonb),
    'obligations', coalesce((select jsonb_agg(jsonb_build_object('code', code, 'nom', nom, 'prix', prix, 'cours', cours,
                           'decision', decision) order by code)
                         from public.obligations_analyse where date = d), '[]'::jsonb),
    'opcvm', coalesce((select jsonb_agg(jsonb_build_object('code', code, 'nom', nom, 'vl', vl, 'date_vl', date_vl,
                           'decision', decision) order by code)
                         from public.opcvm_analyse where date = d), '[]'::jsonb),
    'indices', coalesce((select jsonb_agg(to_jsonb(i) order by i.code) from public.indices i where i.date = d), '[]'::jsonb),
    'corrections', coalesce((select jsonb_agg(to_jsonb(c) order by c.quand desc) from (
                     select * from public.corrections_marche order by quand desc limit 50) c), '[]'::jsonb));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_etats(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.read');
  return jsonb_build_object(
    'postes', coalesce((select jsonb_agg(jsonb_build_object('exercice', e.exercice, 'poste', e.poste, 'valeur', e.valeur, 'statut', e.statut, 'url', e.url,
                  'corrige', (select c.valeur from public.corrections_financieres c where c.actif and c.code = e.code and c.exercice = e.exercice and c.poste = e.poste))
                order by e.exercice desc, e.poste) from public.etats_financiers e where e.code = p_code), '[]'::jsonb),
    'corrections', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'exercice', c.exercice, 'poste', c.poste, 'valeur', c.valeur, 'ancienne', c.ancienne,
                  'motif', c.motif, 'cree_le', c.cree_le, 'par', (select u.email from auth.users u where u.id = c.auteur)) order by c.cree_le desc)
                from public.corrections_financieres c where c.code = p_code and c.actif), '[]'::jsonb),
    'relectures', coalesce((select jsonb_agg(jsonb_build_object('exercice', r.exercice, 'statut', r.statut, 'resultat', r.resultat, 'cree_le', r.cree_le) order by r.cree_le desc)
                from (select * from public.rescan_demandes where code = p_code order by cree_le desc limit 6) r), '[]'::jsonb));
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_exporter(p_user uuid, p_motif text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('users.export');
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif de l''export' using errcode = '22023';
  end if;
  perform public._journaliser('users.export', p_user::text, null, p_motif);
  return jsonb_build_object(
    'compte', (select jsonb_build_object('email', public._email_visible(email), 'inscrit_le', created_at, 'derniere_connexion', last_sign_in_at)
               from auth.users where id = p_user),
    'profil', (select to_jsonb(p) || jsonb_build_object('email', public._email_visible(p.email)) from public.profils p where p.id = p_user),
    'operations', coalesce((select jsonb_agg(to_jsonb(o) - 'user_id' order by o.date, o.id) from public.operations o where o.user_id = p_user), '[]'::jsonb),
    'propositions', coalesce((select jsonb_agg(jsonb_build_object('date', date, 'contenu', contenu) order by date)
                              from public.propositions where user_id = p_user), '[]'::jsonb),
    'exporte_le', now());
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_formules(p_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('abonnements.manage');
  return coalesce((select jsonb_object_agg(u.id, jsonb_build_object('formule', public.formule_effective(u.id),
            'fin', a.fin, 'essai', coalesce(a.essai, false) and a.fin > now()))
          from unnest(p_ids) as u(id) left join public.abonnements a on a.user_id = u.id), '{}'::jsonb);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_fractionnements()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.read');
  return coalesce((select jsonb_agg(jsonb_build_object('ticker', f.ticker, 'date', f.date, 'facteur', f.facteur, 'source', f.source, 'motif', f.motif)
    order by f.date desc) from public.fractionnements f), '[]'::jsonb);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_habilitations()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('roles.read');
  return jsonb_build_object(
    'roles', (select jsonb_agg(to_jsonb(r) order by r.ordre) from public.roles r),
    'permissions', (select jsonb_agg(to_jsonb(p) order by p.ordre) from public.permissions p),
    'matrice', (select jsonb_agg(jsonb_build_array(role, permission)) from public.role_permissions),
    'attributions', coalesce((select jsonb_agg(jsonb_build_object('user_id', ur.user_id, 'email', au.email, 'role', ur.role,
                     'accorde_le', ur.accorde_le, 'expire_le', ur.expire_le,
                     'accorde_par', (select email from auth.users g where g.id = ur.accorde_par)) order by ur.accorde_le)
                   from public.user_roles ur join auth.users au on au.id = ur.user_id), '[]'::jsonb));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_lire_ia(p_code text, p_exercice integer, p_url text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u text := nullif(trim(coalesce(p_url, '')), '');
begin
  perform public._exiger('qualite.corriger');
  delete from public.rescan_demandes where code = upper(trim(p_code)) and exercice = p_exercice and statut = 'en_attente' and mode = 'ia';
  insert into public.rescan_demandes (code, exercice, demande_par, url, mode) values (upper(trim(p_code)), p_exercice, auth.uid(), u, 'ia');
  perform public._journaliser('qualite.lecture_ia', p_code || ' ' || p_exercice, null, null);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_maj_message(p_id bigint, p_statut text, p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.corriger');
  if p_statut not in ('nouveau', 'en_cours', 'traite') then raise exception 'Statut inconnu'; end if;
  update public.messages_contact set statut = p_statut, note = coalesce(left(p_note, 1000), note),
         traite_le = case when p_statut = 'traite' then now() else null end
  where id = p_id;
  if not found then raise exception 'Message introuvable'; end if;
  perform public._journaliser('messages.maj', p_id::text, null, null);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_masquer_cercle(p_cercle uuid, p_masque boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('avis.moderate');
  update public.cercles set masque = p_masque where id = p_cercle;
  if p_masque then update public.cercle_demandes set statut = 'refusee', traite_le = now() where cercle_id = p_cercle and statut = 'en_attente'; end if;
  perform public._journaliser(case when p_masque then 'cercle.masque' else 'cercle.affiche' end, p_cercle::text, null, null);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_messages()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.read');
  return coalesce((select jsonb_agg(to_jsonb(x) order by (x.statut = 'nouveau') desc, x.cree_le desc) from (
    select m.*, (select u.email from auth.users u where u.id = m.user_id) as email_compte
    from public.messages_contact m order by m.cree_le desc limit 300) x), '[]'::jsonb);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_moderer_avis(p_id uuid, p_decision text, p_motif text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('avis.moderate');
  if p_decision not in ('publier', 'refuser', 'mettre_en_avant', 'retirer_avant', 'depublier') then
    raise exception 'Décision inconnue : %', p_decision using errcode = '22023';
  end if;
  if p_decision = 'refuser' and coalesce(trim(p_motif), '') = '' then
    raise exception 'Motif obligatoire pour refuser un avis' using errcode = '22023';
  end if;
  update public.avis set
    statut = case p_decision when 'publier' then 'publie' when 'refuser' then 'refuse' when 'depublier' then 'en_attente' else statut end,
    mis_en_avant = case p_decision when 'mettre_en_avant' then true when 'retirer_avant' then false
                                   when 'refuser' then false when 'depublier' then false else mis_en_avant end,
    motif_refus = case when p_decision = 'refuser' then trim(p_motif) else motif_refus end,
    modere_le = now(), modere_par = public._moi_email()
  where user_id = p_id and (publication or p_decision in ('refuser', 'depublier'));
  if not found then raise exception 'Avis introuvable, ou sans accord de publication' using errcode = 'P0002'; end if;
  perform public._journaliser('avis.' || p_decision, p_id::text, null, p_motif);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_modifier_gestionnaire(p_gestionnaire text, p_sgo_directe boolean, p_distributeurs text[], p_confirme boolean, p_note text, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare avant jsonb; dist text[] := coalesce(p_distributeurs, '{}');
begin
  perform public._exiger('engine.params');
  if coalesce(trim(p_motif), '') = '' then raise exception 'Indiquez le motif de la modification' using errcode = '22023'; end if;
  if coalesce(trim(p_gestionnaire), '') = '' then raise exception 'Gestionnaire manquant' using errcode = '22023'; end if;
  if exists (select 1 from unnest(dist) x where not exists (select 1 from public.sgi s where s.nom = x)) then
    raise exception 'SGI inconnue : ajoutez-la d''abord à la liste' using errcode = '22023';
  end if;
  select to_jsonb(g) into avant from public.gestionnaires_acces g where gestionnaire = p_gestionnaire;
  insert into public.gestionnaires_acces (gestionnaire, sgo_directe, distributeurs, confirme, note, modifie_le, modifie_par)
  values (trim(p_gestionnaire), coalesce(p_sgo_directe, true), dist, coalesce(p_confirme, false), nullif(trim(p_note), ''),
          now(), public._moi_email())
  on conflict (gestionnaire) do update set sgo_directe = excluded.sgo_directe, distributeurs = excluded.distributeurs,
    confirme = excluded.confirme, note = excluded.note, modifie_le = now(), modifie_par = excluded.modifie_par;
  perform public._journaliser('engine.params', 'univers : ' || trim(p_gestionnaire),
    jsonb_build_object('avant', avant, 'apres', jsonb_build_object('sgo_directe', p_sgo_directe, 'distributeurs', dist,
                                                                    'confirme', p_confirme)), p_motif);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_modifier_parametre(p_cle text, p_valeur jsonb, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare def jsonb; avant jsonb; n numeric;
begin
  perform public._exiger('engine.params');
  select d into def from jsonb_array_elements(public._parametres_definis()) d where d ->> 'cle' = p_cle;
  if def is null then raise exception 'Paramètre inconnu : %', p_cle using errcode = '22023'; end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif de la modification' using errcode = '22023';
  end if;
  if p_valeur is not null and jsonb_typeof(p_valeur) <> 'null' then
    if def ->> 'type' = 'choix' then
      if jsonb_typeof(p_valeur) <> 'string'
         or not exists (select 1 from jsonb_array_elements(def -> 'options') o where o ->> 'valeur' = p_valeur #>> '{}') then
        raise exception 'Choix attendu parmi : %', (select string_agg(o ->> 'valeur', ', ') from jsonb_array_elements(def -> 'options') o)
          using errcode = '22023';
      end if;
    elsif def ->> 'type' = 'codes' then
      if jsonb_typeof(p_valeur) <> 'array' or exists (select 1 from jsonb_array_elements(p_valeur) x
                                                      where jsonb_typeof(x) <> 'string' or x #>> '{}' !~ '^[A-Z0-9]{2,12}$') then
        raise exception 'Liste de codes attendue (ex. ["SDSC", "BICC"])' using errcode = '22023';
      end if;
    else
      if jsonb_typeof(p_valeur) <> 'number' then raise exception 'Nombre attendu' using errcode = '22023'; end if;
      n := p_valeur::text::numeric;
      if n < (def ->> 'min')::numeric or n > (def ->> 'max')::numeric then
        raise exception 'Valeur hors bornes (% à %)', def ->> 'min', def ->> 'max' using errcode = '22023';
      end if;
    end if;
  end if;
  select valeur into avant from public.parametres_moteur where cle = p_cle;
  if p_valeur is null or jsonb_typeof(p_valeur) = 'null' then
    delete from public.parametres_moteur where cle = p_cle;
  else
    insert into public.parametres_moteur (cle, valeur, modifie_le, modifie_par) values (p_cle, p_valeur, now(), public._moi_email())
    on conflict (cle) do update set valeur = excluded.valeur, modifie_le = now(), modifie_par = excluded.modifie_par;
  end if;
  perform public._journaliser('engine.params', p_cle, jsonb_build_object('avant', avant, 'apres', p_valeur), p_motif);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_modifier_quotas(p_formule text, p_questions integer, p_questions_debut integer, p_approfondies integer, p_pages integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('abonnements.manage');
  if least(p_questions, p_questions_debut, p_approfondies, p_pages) < 0 or greatest(p_questions, p_questions_debut, p_approfondies, p_pages) > 10000 then
    raise exception 'Quota invalide' using errcode = '22023'; end if;
  update public.quotas_formules set questions = p_questions, questions_debut = p_questions_debut, approfondies = p_approfondies,
    pages = p_pages, maj_le = now() where formule = p_formule;
  if not found then raise exception 'Formule inconnue'; end if;
  perform public._journaliser('quotas.modifies', p_formule, null, format('%s questions (%s la 1re semaine), %s approfondies, %s pages', p_questions, p_questions_debut, p_approfondies, p_pages));
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_modifier_tarif(p_objet text, p_prix integer, p_actif boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare avant integer;
begin
  perform public._exiger('abonnements.manage');
  if p_prix < 0 or p_prix > 1000000 then raise exception 'Prix invalide' using errcode = '22023'; end if;
  select prix into avant from public.tarifs where objet = p_objet for update;
  if not found then raise exception 'Offre inconnue'; end if;
  update public.tarifs set prix = p_prix, actif = coalesce(p_actif, actif), maj_le = now() where objet = p_objet;
  perform public._journaliser('tarif.modifie', p_objet, null, format('%s F → %s F%s', avant, p_prix, case when p_actif = false then ' (désactivé)' else '' end));
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_moi()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'email', (select email from auth.users where id = auth.uid()),
    'mfa', public.mfa_ok(),
    'roles', coalesce((select jsonb_agg(r.libelle order by r.ordre) from public.user_roles ur
                       join public.roles r on r.code = ur.role
                       where ur.user_id = auth.uid() and (ur.expire_le is null or ur.expire_le > now())), '[]'::jsonb),
    'permissions', coalesce((select jsonb_agg(distinct rp.permission) from public.user_roles ur
                             join public.role_permissions rp on rp.role = ur.role
                             where ur.user_id = auth.uid() and (ur.expire_le is null or ur.expire_le > now())), '[]'::jsonb));
$function$
;
CREATE OR REPLACE FUNCTION public.admin_parametres()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('engine.params');
  return (select jsonb_agg(d || jsonb_build_object('valeur', pm.valeur, 'modifie_le', pm.modifie_le, 'modifie_par', pm.modifie_par))
          from jsonb_array_elements(public._parametres_definis()) d
          left join public.parametres_moteur pm on pm.cle = d ->> 'cle');
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_portefeuille(p_user uuid, p_motif text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('users.read_portfolio');
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif de la consultation' using errcode = '22023';
  end if;
  perform public._journaliser('users.read_portfolio', p_user::text, null, p_motif);
  return jsonb_build_object(
    'proposition', (select contenu from public.propositions where user_id = p_user order by date desc limit 1),
    'operations',  coalesce((select jsonb_agg(to_jsonb(o) - 'user_id' order by o.date, o.id)
                             from public.operations o where o.user_id = p_user), '[]'::jsonb));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_prise_en_main(p_jours integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare j integer := greatest(7, least(coalesce(p_jours, 30), 365));
begin
  perform public._exiger('dashboard.read');
  return (
    with cohorte as (
      select p.id, p.onboarding_fini_le as debut
      from public.profils p
      where p.onboarding_fini_le >= now() - make_interval(days => j) and not p.suspendu
    ),
    ev as (
      select e.user_id, e.evenement, e.etape
      from public.tutoriel_evenements e join cohorte c on c.id = e.user_id
    ),
    par_user as (
      select c.id, c.debut,
        (select min(o.cree_le) from public.operations o where o.user_id = c.id and o.type in ('DEPOT', 'SOLDE')) as premier_depot,
        (select min(o.cree_le) from public.operations o where o.user_id = c.id and o.type = 'ACHAT') as premier_achat,
        (select min(o.cree_le) from public.operations o where o.user_id = c.id) as premiere_op,
        exists (select 1 from ev where ev.user_id = c.id and ev.evenement = 'visite_proposee') as proposee,
        exists (select 1 from ev where ev.user_id = c.id and ev.evenement = 'visite_commencee') as commencee,
        exists (select 1 from ev where ev.user_id = c.id and ev.evenement = 'visite_terminee') as terminee,
        exists (select 1 from ev where ev.user_id = c.id and ev.evenement = 'visite_passee') as passee,
        exists (select 1 from ev where ev.user_id = c.id and ev.evenement = 'visite_plus_tard') as plus_tard,
        coalesce((select max(ev.etape::integer) from ev
                  where ev.user_id = c.id and ev.evenement = 'visite_etape' and ev.etape ~ '^[0-9]{1,2}$'), 0) as etape_max,
        exists (select 1 from ev where ev.user_id = c.id and ev.evenement = 'pas_termine' and ev.etape = 'alertes') as alertes,
        exists (select 1 from ev where ev.user_id = c.id and ev.evenement = 'pas_termine' and ev.etape = 'robot') as robot,
        exists (select 1 from public.coffre_plans cp where cp.user_id = c.id) as plan,
        exists (select 1 from ev where ev.user_id = c.id and ev.evenement = 'liste_terminee') as liste
      from cohorte c
    )
    select jsonb_build_object(
      'jours', j,
      'cohorte', count(*),
      'visite', jsonb_build_object(
        'proposee', count(*) filter (where proposee), 'commencee', count(*) filter (where commencee),
        'terminee', count(*) filter (where terminee), 'passee', count(*) filter (where passee),
        'plus_tard', count(*) filter (where plus_tard)),
      'entonnoir', (select coalesce(jsonb_agg(jsonb_build_object('etape', s, 'n',
                      (select count(*) from par_user u where u.etape_max >= s)) order by s), '[]'::jsonb)
                    from generate_series(1, 5) s),
      'premiers_pas', jsonb_build_object(
        'depot', count(*) filter (where premier_depot is not null),
        'achat', count(*) filter (where premier_achat is not null),
        'alertes', count(*) filter (where alertes), 'robot', count(*) filter (where robot),
        'plan', count(*) filter (where plan), 'liste', count(*) filter (where liste)),
      'activation_7j', count(*) filter (where premiere_op <= debut + interval '7 days'),
      'achat_14j', count(*) filter (where premier_achat <= debut + interval '14 days'),
      'delai_depot_h', percentile_cont(0.5) within group (order by extract(epoch from (premier_depot - debut)) / 3600)
                         filter (where premier_depot >= debut),
      'delai_achat_h', percentile_cont(0.5) within group (order by extract(epoch from (premier_achat - debut)) / 3600)
                         filter (where premier_achat >= debut),
      'relances', (select count(*) from ev where ev.evenement = 'visite_relancee'),
      'liste_masquee', (select count(distinct ev.user_id) from ev where ev.evenement = 'liste_masquee'),
      'guides', (select coalesce(jsonb_object_agg(etape, n), '{}'::jsonb) from (
                   select ev.etape, count(distinct ev.user_id) n from ev where ev.evenement = 'pas_guide' and ev.etape is not null group by ev.etape) t),
      'astuces', (select coalesce(jsonb_object_agg(etape, n), '{}'::jsonb) from (
                    select ev.etape, count(distinct ev.user_id) n from ev where ev.evenement = 'astuce_vue' and ev.etape is not null group by ev.etape) t),
      'semaines', (select coalesce(jsonb_agg(to_jsonb(w) order by w.semaine), '[]'::jsonb) from (
                     select date_trunc('week', u.debut)::date as semaine, count(*) as inscrits,
                            count(*) filter (where u.terminee) as visite_terminee,
                            count(*) filter (where u.premiere_op <= u.debut + interval '7 days') as activation_7j,
                            count(*) filter (where u.premier_achat <= u.debut + interval '14 days') as achat_14j
                     from par_user u group by 1) w))
    from par_user);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_propositions_ia(p_statut text DEFAULT 'a_valider'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.read');
  return jsonb_build_object(
    'propositions', coalesce((select jsonb_agg(to_jsonb(x) order by x.cree_le desc) from (
        select id, code, exercice, postes, liasse, controles, unite, remarques, modele, cout_usd, document, statut, cree_le, traite_le, note
        from public.propositions_ia where p_statut is null or statut = p_statut order by cree_le desc limit 100) x), '[]'::jsonb),
    'depense_mois', (select coalesce(sum(cout_usd), 0) from public.propositions_ia where cree_le >= date_trunc('month', now())));
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_publier_annonce(p_message text, p_niveau text, p_fin timestamp with time zone, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare id_a bigint;
begin
  perform public._exiger('comms.manage');
  if coalesce(trim(p_message), '') = '' or length(trim(p_message)) > 500 then
    raise exception 'Message obligatoire (500 caractères au plus)' using errcode = '22023';
  end if;
  if p_niveau not in ('info', 'attention', 'maintenance') then
    raise exception 'Niveau inconnu : %', p_niveau using errcode = '22023';
  end if;
  if p_fin is not null and p_fin <= now() then
    raise exception 'La date de fin doit être dans le futur' using errcode = '22023';
  end if;
  update public.annonces set actif = false where actif;              -- une seule bannière à la fois
  insert into public.annonces (message, niveau, fin, cree_par) values (trim(p_message), p_niveau, p_fin, public._moi_email())
  returning id into id_a;
  perform public._journaliser('comms.publish', id_a::text, jsonb_build_object('niveau', p_niveau, 'fin', p_fin, 'message', trim(p_message)), p_motif);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_publier_document(p_type text, p_titre text, p_texte text, p_motif text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v integer;
begin
  perform public._exiger('compliance.manage');
  if p_type not in ('cgu', 'avertissement') then raise exception 'Type inconnu : %', p_type using errcode = '22023'; end if;
  if coalesce(trim(p_titre), '') = '' or length(trim(coalesce(p_texte, ''))) < 20 then
    raise exception 'Titre et texte (20 caractères au moins) obligatoires' using errcode = '22023';
  end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif de la publication' using errcode = '22023';
  end if;
  select coalesce(max(version), 0) + 1 into v from public.documents_legaux where type = p_type;
  insert into public.documents_legaux (type, version, titre, texte, publie_par)
  values (p_type, v, trim(p_titre), trim(p_texte), public._moi_email());
  perform public._journaliser('compliance.publish', p_type || ' v' || v, jsonb_build_object('titre', trim(p_titre)), p_motif);
  return v;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_qualite_resume()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.read');
  return jsonb_build_object(
    'ouvertes', coalesce((select jsonb_object_agg(domaine, n) from (select domaine, count(*) n from public.anomalies_donnees where statut = 'ouverte' group by 1) x), '{}'::jsonb),
    'hautes', (select count(*) from public.anomalies_donnees where statut = 'ouverte' and gravite = 'haute'),
    'corrigees_30j', (select count(*) from public.anomalies_donnees where statut in ('corrigee', 'resolue') and traite_le > now() - interval '30 days'),
    'relectures', (select count(*) from public.rescan_demandes where statut = 'en_attente'),
    'derniere_analyse', (select max(vu_le) from public.anomalies_donnees));
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_refaire_resume(p_id bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.corriger');
  delete from public.resumes_notations where id = p_id and statut <> 'valide';
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_rejeter_ia(p_id bigint, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.corriger');
  update public.propositions_ia set statut = 'rejetee', traite_le = now(), traite_par = auth.uid(), note = left(p_motif, 300)
  where id = p_id and statut = 'a_valider';
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_rejeter_resume(p_id bigint, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.corriger');
  update public.resumes_notations set statut = 'rejete', valide_le = null, note = left(p_motif, 300) where id = p_id;
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_relancer(p_motif text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare jeton text; req bigint; id_t bigint;
begin
  perform public._exiger('batch.run');
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif de la relance' using errcode = '22023';
  end if;
  if exists (select 1 from public.traitements where statut in ('demande', 'en_cours') and debut > now() - interval '20 minutes') then
    raise exception 'Un traitement est déjà demandé ou en cours : patientez quelques minutes' using errcode = '55006';
  end if;
  jeton := public._jeton_relance();
  if jeton is null or to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null then
    raise exception 'Relance non configurée : voir docs/ADMIN.md (jeton GitHub dans le coffre-fort Supabase)' using errcode = '55000';
  end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3)' into req using
    'https://api.github.com/repos/BAFIGO/brvm-portefeuille/actions/workflows/quotidien.yml/dispatches',
    '{"ref": "main"}'::jsonb,
    jsonb_build_object('Authorization', 'Bearer ' || jeton, 'Accept', 'application/vnd.github+json',
                       'X-GitHub-Api-Version', '2022-11-28', 'User-Agent', 'brvm-admin', 'Content-Type', 'application/json');
  insert into public.traitements (statut, declencheur, demande_par, details)
  values ('demande', 'console', public._moi_email(), jsonb_build_object('requete', req, 'motif', trim(p_motif)))
  returning id into id_t;
  perform public._journaliser('batch.run', id_t::text, jsonb_build_object('requete', req), p_motif);
  return jsonb_build_object('id', id_t, 'requete', req);
end;
$function$
;

-- ===== copie_prod_05_fonctions_c =====
set check_function_bodies = off;
CREATE OR REPLACE FUNCTION public.admin_relectures(p_jours integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.read');
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', r.id, 'code', r.code, 'exercice', r.exercice, 'statut', r.statut, 'resultat', r.resultat, 'url', r.url, 'mode', r.mode,
      'cree_le', r.cree_le, 'traite_le', r.traite_le,
      'par', (select u.email from auth.users u where u.id = r.demande_par)) order by (r.statut = 'en_attente') desc, r.cree_le desc)
    from public.rescan_demandes r
    where r.statut = 'en_attente' or r.cree_le >= now() - make_interval(days => greatest(coalesce(p_jours, 30), 1))), '[]'::jsonb);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_rescanner(p_code text, p_exercice integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.corriger');
  insert into public.rescan_demandes (code, exercice, demande_par) values (upper(trim(p_code)), p_exercice, auth.uid())
  on conflict do nothing;
  perform public._journaliser('qualite.relecture', p_code || ' ' || p_exercice, null, null);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_rescanner_lot(p_items jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n integer := 0; x jsonb;
begin
  perform public._exiger('qualite.corriger');
  for x in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    if coalesce(x->>'code', '') <> '' and (x->>'exercice') ~ '^\d{4}$' then
      insert into public.rescan_demandes (code, exercice, demande_par)
      values (upper(trim(x->>'code')), (x->>'exercice')::integer, auth.uid())
      on conflict do nothing;
      if found then n := n + 1; end if;
    end if;
  end loop;
  if n > 0 then perform public._journaliser('qualite.relecture', n || ' document(s)', null, null); end if;
  return n;
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_rescanner_source(p_code text, p_exercice integer, p_url text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u text := nullif(trim(coalesce(p_url, '')), '');
begin
  perform public._exiger('qualite.corriger');
  if u is not null and u !~* '^(https?://|storage:)' then
    raise exception 'Le lien doit commencer par http:// ou https://';
  end if;
  delete from public.rescan_demandes where code = upper(trim(p_code)) and exercice = p_exercice and statut = 'en_attente';
  insert into public.rescan_demandes (code, exercice, demande_par, url) values (upper(trim(p_code)), p_exercice, auth.uid(), u);
  perform public._journaliser('qualite.relecture', p_code || ' ' || p_exercice || coalesce(' · ' || left(u, 120), ''), null, null);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_resumes_notations()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.read');
  return coalesce((select jsonb_agg(to_jsonb(x) order by (x.statut = 'a_valider') desc, x.cree_le desc) from (
    select id, code, agence, periode, plus, moins, lu, url, statut, cree_le, valide_le, note
    from public.resumes_notations order by cree_le desc limit 200) x), '[]'::jsonb);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_retirer_annonce(p_id bigint, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('comms.manage');
  update public.annonces set actif = false where id = p_id;
  if not found then raise exception 'Annonce introuvable' using errcode = 'P0002'; end if;
  perform public._journaliser('comms.withdraw', p_id::text, null, p_motif);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_retirer_role(p_user uuid, p_role text, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('roles.assign');
  if p_role = 'super_admin' and (select count(*) from public.user_roles
                                 where role = 'super_admin' and (expire_le is null or expire_le > now())) <= 1
     and exists (select 1 from public.user_roles where user_id = p_user and role = 'super_admin') then
    raise exception 'Impossible de retirer le dernier super-administrateur' using errcode = '42501';
  end if;
  delete from public.user_roles where user_id = p_user and role = p_role;
  perform public._journaliser('roles.revoke', p_user::text, jsonb_build_object('role', p_role), p_motif);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_sgi(p_nom text, p_actif boolean, p_motif text, p_pays text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n text := trim(coalesce(p_nom, '')); c text := nullif(upper(trim(coalesce(p_pays, ''))), '');
begin
  perform public._exiger('engine.params');
  if coalesce(trim(p_motif), '') = '' then raise exception 'Indiquez le motif de la modification' using errcode = '22023'; end if;
  if length(n) not between 2 and 80 then raise exception 'Nom de SGI attendu (2 à 80 caractères)' using errcode = '22023'; end if;
  if c is not null and c !~ '^[A-Z]{2}$' then raise exception 'Pays attendu : code à 2 lettres (CI, SN…)' using errcode = '22023'; end if;
  insert into public.sgi (nom, actif, pays, modifie_le, modifie_par) values (n, coalesce(p_actif, true), c, now(), public._moi_email())
  on conflict (nom) do update set actif = excluded.actif, pays = coalesce(excluded.pays, public.sgi.pays),
    modifie_le = now(), modifie_par = excluded.modifie_par;
  perform public._journaliser('engine.params', 'univers : SGI ' || n, jsonb_build_object('actif', coalesce(p_actif, true), 'pays', c), p_motif);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_supprimer(p_user uuid, p_confirmation text, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare mail text;
begin
  perform public._exiger('users.delete');
  if p_user = auth.uid() then
    raise exception 'Vous ne pouvez pas supprimer votre propre compte' using errcode = '42501';
  end if;
  select email into mail from auth.users where id = p_user;
  if mail is null then raise exception 'Utilisateur introuvable' using errcode = 'P0002'; end if;
  if lower(trim(coalesce(p_confirmation, ''))) <> lower(mail) then
    raise exception 'La confirmation ne correspond pas à l''adresse du compte' using errcode = '22023';
  end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif de la suppression' using errcode = '22023';
  end if;
  perform public._journaliser('users.delete', p_user::text,
    jsonb_build_object('operations', (select count(*) from public.operations where user_id = p_user)), p_motif);
  delete from auth.users where id = p_user;     -- profil, opérations, propositions et rôles suivent (cascade)
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_suspendre(p_user uuid, p_suspendre boolean, p_motif text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('users.suspend');
  if p_user = auth.uid() then
    raise exception 'Vous ne pouvez pas suspendre votre propre compte' using errcode = '42501';
  end if;
  update public.profils set suspendu = p_suspendre where id = p_user;
  if not found then raise exception 'Utilisateur introuvable' using errcode = 'P0002'; end if;
  perform public._journaliser(case when p_suspendre then 'users.suspend' else 'users.reactivate' end,
                              p_user::text, null, p_motif);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_tableau_de_bord()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare derniere date;
begin
  perform public._exiger('dashboard.read');
  select max(date) into derniere from public.seances;
  return jsonb_build_object(
    'utilisateurs',        (select count(*) from auth.users),
    'nouveaux_7j',         (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'actifs_7j',           (select count(*) from auth.users where last_sign_in_at > now() - interval '7 days'),
    'actifs_30j',          (select count(*) from auth.users where last_sign_in_at > now() - interval '30 days'),
    'avec_portefeuille',   (select count(distinct user_id) from public.operations),
    'operations',          (select count(*) from public.operations),
    'email_soir',          (select count(*) from public.profils where recevoir_email and not suspendu),
    'suspendus',           (select count(*) from public.profils where suspendu),
    'profils',             (select coalesce(jsonb_object_agg(profil, n), '{}'::jsonb)
                              from (select profil, count(*) n from public.profils group by profil) t),
    'budget_total',        (select coalesce(sum(budget), 0) from public.profils),
    'derniere_seance',     derniere,
    'publie_le',           (select publie_le from public.seances where date = derniere),
    'propositions_seance', (select count(*) from public.propositions where date = derniere),
    'inscriptions_30j',    (select coalesce(jsonb_agg(jsonb_build_object('jour', j, 'n', n) order by j), '[]'::jsonb)
                              from (select created_at::date j, count(*) n from auth.users
                                    where created_at > now() - interval '30 days' group by 1) t),
    'seances',             (select coalesce(jsonb_agg(to_jsonb(s) order by s.date desc), '[]'::jsonb) from (
                              select se.date, se.publie_le, se.modele_valide, se.nb_actions, se.nb_obligations, se.nb_opcvm,
                                     (select count(*) from public.propositions p where p.date = se.date) propositions
                              from public.seances se order by se.date desc limit 10) s));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_tarifs()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('abonnements.manage');
  return jsonb_build_object(
    'tarifs', (select jsonb_agg(to_jsonb(t) order by t.ordre) from public.tarifs t),
    'quotas', (select jsonb_agg(to_jsonb(q) order by case q.formule when 'decouverte' then 1 when 'essentiel' then 2 else 3 end) from public.quotas_formules q));
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_traitements()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('batch.read');
  return jsonb_build_object(
    'relance_configuree', public._jeton_relance() is not null and to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is not null,
    'traitements', coalesce((select jsonb_agg(to_jsonb(t) order by t.debut desc) from (
                     select * from public.traitements order by debut desc limit 60) t), '[]'::jsonb));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_traiter_anomalie(p_id bigint, p_statut text, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.corriger');
  if p_statut not in ('ouverte', 'corrigee', 'ignoree') then raise exception 'Statut inconnu'; end if;
  if p_statut = 'ignoree' and coalesce(trim(p_note), '') = '' then raise exception 'Indiquez pourquoi cette anomalie est ignorée'; end if;
  update public.anomalies_donnees set statut = p_statut, note = nullif(trim(left(coalesce(p_note, ''), 300)), ''),
    traite_le = case when p_statut = 'ouverte' then null else now() end, traite_par = case when p_statut = 'ouverte' then null else auth.uid() end
  where id = p_id;
  perform public._journaliser('qualite.anomalie.' || p_statut, p_id::text, null, p_note);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_traiter_demande(p_id bigint, p_activer boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.abonnement_demandes; t public.tarifs; f text; base timestamptz; par uuid; premier boolean;
begin
  perform public._exiger('abonnements.manage');
  select * into d from public.abonnement_demandes where id = p_id and statut = 'en_attente' for update;
  if not found then raise exception 'Demande introuvable ou déjà traitée'; end if;
  update public.abonnement_demandes set statut = case when p_activer then 'activee' else 'refusee' end, traite_le = now() where id = p_id;
  if not p_activer then perform public._journaliser('abonnement.refuse', p_id::text, null, d.objet); return; end if;
  select * into t from public.tarifs where objet = d.objet;
  if d.objet like 'pack%' then
    insert into public.credits (user_id, questions, pages, expire_le)
    values (d.user_id, coalesce(t.credit_questions, 0), coalesce(t.credit_pages, 0), now() + interval '3 months')
    on conflict (user_id) do update set questions = public.credits.questions + excluded.questions, pages = public.credits.pages + excluded.pages,
      expire_le = greatest(coalesce(public.credits.expire_le, now()), now()) + interval '3 months';
  else
    f := split_part(d.objet, '_', 1);
    premier := not exists (select 1 from public.abonnement_demandes x where x.user_id = d.user_id and x.statut = 'activee' and x.id <> d.id
                           and x.objet not like 'pack%');
    select case when a.formule = f and a.fin > now() and not a.essai then a.fin else now() end into base from public.abonnements a where a.user_id = d.user_id;
    insert into public.abonnements (user_id, formule, fin, essai, source, maj_le)
    values (d.user_id, f, coalesce(base, now()) + make_interval(months => coalesce(t.duree_mois, 1)), false, 'paiement', now())
    on conflict (user_id) do update set formule = excluded.formule, fin = excluded.fin, essai = false, source = 'paiement', maj_le = now();
    select parrain into par from public.parrainages where filleul = d.user_id and recompense_le is null;
    if premier and par is not null then
      insert into public.abonnements (user_id, formule, fin, essai, source) values (par, 'essentiel', now() + interval '1 month', false, 'parrainage')
      on conflict (user_id) do update set
        fin = case when public.abonnements.formule <> 'decouverte' and public.abonnements.fin > now() then public.abonnements.fin + interval '1 month' else now() + interval '1 month' end,
        formule = case when public.abonnements.formule = 'investisseur' and public.abonnements.fin > now() then 'investisseur' else 'essentiel' end,
        essai = false, maj_le = now();
      update public.parrainages set recompense_le = now() where filleul = d.user_id;
    end if;
  end if;
  perform public._journaliser('abonnement.active', p_id::text, null, d.objet);
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_univers()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d date := (select max(date) from public.seances);
begin
  perform public._exiger('engine.params');
  return jsonb_build_object(
    'sgi', coalesce((select jsonb_agg(jsonb_build_object('nom', nom, 'actif', actif, 'pays', pays) order by nom) from public.sgi), '[]'::jsonb),
    'gestionnaires', coalesce((select jsonb_agg(jsonb_build_object(
        'gestionnaire', g.gestionnaire, 'sgo_directe', g.sgo_directe, 'distributeurs', to_jsonb(g.distributeurs),
        'confirme', g.confirme, 'note', g.note, 'modifie_le', g.modifie_le, 'modifie_par', g.modifie_par,
        'fonds', (select count(*) from public.opcvm_analyse o where o.date = d and o.gestionnaire = g.gestionnaire))
      order by g.gestionnaire) from public.gestionnaires_acces g), '[]'::jsonb),
    -- gestionnaires présents dans les données du jour mais absents de la table (nouvelle société de gestion)
    'inconnus', coalesce((select jsonb_agg(distinct o.gestionnaire) from public.opcvm_analyse o
                          where o.date = d and o.gestionnaire is not null
                            and not exists (select 1 from public.gestionnaires_acces g where g.gestionnaire = o.gestionnaire)), '[]'::jsonb));
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_utilisateurs(p_recherche text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('users.read');
  return coalesce((select jsonb_agg(to_jsonb(u) order by u.inscrit_le desc) from (
    select au.id,
           public._email_visible(au.email) as email,
           au.created_at as inscrit_le, au.last_sign_in_at as derniere_connexion,
           p.profil, p.budget, p.recevoir_email, coalesce(p.suspendu, false) as suspendu, p.cgu_version,
           (select count(*) from public.operations o where o.user_id = au.id) as operations,
           (select max(date) from public.propositions pr where pr.user_id = au.id) as derniere_proposition,
           exists (select 1 from public.user_roles ur where ur.user_id = au.id) as a_un_role
    from auth.users au left join public.profils p on p.id = au.id
    where p_recherche is null or au.email ilike '%' || p_recherche || '%'
    order by au.created_at desc limit 500) u), '[]'::jsonb);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_valider_ia(p_id bigint, p_valeurs jsonb, p_motif text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r public.propositions_ia; n integer;
begin
  perform public._exiger('qualite.corriger');
  select * into r from public.propositions_ia where id = p_id and statut = 'a_valider';
  if not found then raise exception 'Proposition introuvable ou déjà traitée'; end if;
  -- le motif (300 caractères maximum) garde la trace : lecture IA, remarque de l'analyste, document source
  n := public.admin_corriger_postes(r.code, r.exercice, p_valeurs,
         left('Lecture IA validée' || coalesce(' · ' || nullif(trim(p_motif), ''), '') || coalesce(' · ' || r.document, ' · document déposé'), 300));
  update public.propositions_ia set statut = 'validee', traite_le = now(), traite_par = auth.uid(), note = left(p_motif, 300) where id = p_id;
  return n;
end; $function$
;
CREATE OR REPLACE FUNCTION public.admin_valider_resume(p_id bigint, p_plus jsonb, p_moins jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform public._exiger('qualite.corriger');
  update public.resumes_notations set plus = coalesce(p_plus, plus), moins = coalesce(p_moins, moins),
         statut = 'valide', valide_le = now(), valide_par = auth.uid()
  where id = p_id;
  if not found then raise exception 'Résumé introuvable'; end if;
  perform public._journaliser('qualite.resume_notation', p_id::text, null, null);
end; $function$
;
CREATE OR REPLACE FUNCTION public.annuler_demande(p_id bigint)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  update public.cercle_demandes set statut = 'annulee', traite_le = now() where id = p_id and user_id = auth.uid() and statut = 'en_attente';
$function$
;
CREATE OR REPLACE FUNCTION public.apercu_cercle(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object('nom', c.nom, 'objectif_jours', c.objectif_jours, 'objectif_pct', c.objectif_pct,
           'membres', (select count(*) from public.cercle_membres m where m.cercle_id = c.id),
           'deja', exists (select 1 from public.cercle_membres m where m.cercle_id = c.id and m.user_id = auth.uid()))
  from public.cercles c where c.code = upper(trim(p_code)) and auth.uid() is not null;
$function$
;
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
CREATE OR REPLACE FUNCTION public.bafibot_garder_50()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  delete from public.bafibot_messages m
   where m.user_id = new.user_id
     and m.id < (select x.id from public.bafibot_messages x where x.user_id = new.user_id
                  order by x.id desc offset 99 limit 1);
  return null;
end $function$
;
CREATE OR REPLACE FUNCTION public.cercles_publics(p_onglet text DEFAULT 'top'::text, p_rythme text DEFAULT NULL::text, p_taille text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare moi uuid := auth.uid(); filtres boolean := public.formule_effective(auth.uid()) = 'investisseur';
        v_mois text := to_char(now(), 'YYYY-MM'); res jsonb;
begin
  if moi is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  with base as (
    select c.id, c.nom, c.presentation, c.cree_le,
           (select count(*) from public.cercle_membres m where m.cercle_id = c.id) as n,
           public._capacite_cercle(c.id) as cap,
           (select case when sum(e.attendues_mois) filter (where e.mois = v_mois) > 0
                        then sum(e.tenues_mois) filter (where e.mois = v_mois)::numeric / sum(e.attendues_mois) filter (where e.mois = v_mois) end
            from public.cercle_membres m left join public.epargne_publique e on e.user_id = m.user_id where m.cercle_id = c.id) as reg,
           (select round(avg(coalesce(e.serie, 0)), 1) from public.cercle_membres m left join public.epargne_publique e on e.user_id = m.user_id
            where m.cercle_id = c.id) as serie_moy,
           (select mode() within group (order by coalesce(e.unite, 'jour')) from public.cercle_membres m
            left join public.epargne_publique e on e.user_id = m.user_id where m.cercle_id = c.id) as rythme,
           exists (select 1 from public.cercle_membres m where m.cercle_id = c.id and m.user_id = moi) as membre,
           exists (select 1 from public.cercle_demandes d where d.cercle_id = c.id and d.user_id = moi and d.statut = 'en_attente') as demande
    from public.cercles c
    where c.public and not c.masque and public.formule_effective(c.createur) <> 'decouverte'
  ), choix as (
    select b.*, row_number() over (order by b.reg desc nulls last, b.serie_moy desc, b.cree_le) as rang
    from base b
    where case when p_onglet = 'top' then b.n >= 3 and b.cree_le <= now() - interval '1 month'
               else b.n < b.cap end
      and (not filtres or p_rythme is null or b.rythme = p_rythme)
      and (not filtres or p_taille is null or (p_taille = 'petit' and b.n <= 12) or (p_taille = 'moyen' and b.n between 13 and 30)
           or (p_taille = 'grand' and b.n > 30))
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nom', nom, 'presentation', presentation, 'membres', n, 'capacite', cap,
           'places', greatest(cap - n, 0), 'regularite', reg, 'serie_moyenne', serie_moy, 'rythme', rythme, 'rang', rang,
           'nouveau', cree_le > now() - interval '1 month', 'membre', membre, 'demande', demande) order by rang), '[]'::jsonb)
  into res
  from choix where rang <= case when p_onglet = 'top' then 10 else 30 end;
  return jsonb_build_object('cercles', res, 'filtres', filtres);
end; $function$
;
CREATE OR REPLACE FUNCTION public.chiffres_communaute()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d jsonb; quand timestamptz;
begin
  select donnees, calcule_le into d, quand from public.chiffres_communaute where id = 1;
  if quand is null or quand < now() - interval '6 hours' then
    if pg_try_advisory_xact_lock(4818) then                -- un seul calcul à la fois
      d := public._calculer_chiffres_communaute();
      quand := now();
    end if;
  end if;
  return coalesce(d, jsonb_build_object('seuil_atteint', false)) || jsonb_build_object('maj', quand);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.consommer(p_type text, p_n integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare moi uuid := auth.uid(); f text; q jsonb; m text := to_char(now(), 'YYYY-MM'); u public.usage_mensuel;
        col text; lim integer; deja integer; credit integer;
begin
  if moi is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  if p_type not in ('question', 'approfondie', 'pages') or p_n < 1 or p_n > 60 then raise exception 'Demande invalide' using errcode = '22023'; end if;
  f := public.formule_effective(moi); q := public._quotas(f, moi);
  insert into public.usage_mensuel (user_id, mois) values (moi, m) on conflict do nothing;
  select * into u from public.usage_mensuel where user_id = moi and mois = m for update;
  col := case p_type when 'question' then 'questions' when 'approfondie' then 'approfondies' else 'pages' end;
  lim := (q ->> col)::int;
  deja := case col when 'questions' then u.questions when 'approfondies' then u.approfondies else u.pages end;
  if deja + p_n <= lim then
    execute format('update public.usage_mensuel set %I = %I + $1 where user_id = $2 and mois = $3', col, col) using p_n, moi, m;
    return jsonb_build_object('ok', true, 'formule', f, 'reste', lim - deja - p_n);
  end if;
  if p_type <> 'approfondie' then                       -- les packs ne couvrent pas les questions approfondies
    select case when p_type = 'question' then questions else pages end into credit
      from public.credits where user_id = moi and (expire_le is null or expire_le > now()) for update;
    if coalesce(credit, 0) >= p_n then
      if p_type = 'question' then update public.credits set questions = questions - p_n where user_id = moi;
      else update public.credits set pages = pages - p_n where user_id = moi; end if;
      return jsonb_build_object('ok', true, 'formule', f, 'reste', 0, 'credits', credit - p_n);
    end if;
  end if;
  return jsonb_build_object('ok', false, 'formule', f, 'reste', greatest(lim - deja, 0),
    'raison', case p_type when 'question' then 'quota_questions' when 'approfondie' then 'quota_approfondies' else 'quota_pages' end);
end; $function$
;
CREATE OR REPLACE FUNCTION public.creer_cercle(p_nom text, p_objectif integer DEFAULT 80)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare moi uuid := auth.uid(); c public.cercles;
begin
  if moi is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  if public.est_suspendu() then raise exception 'Compte suspendu' using errcode = '42501'; end if;
  if (select count(*) from public.cercles where createur = moi) >= 5 then
    raise exception 'Vous avez déjà créé 5 cercles : c''est le maximum' using errcode = '22023'; end if;
  insert into public.cercles (nom, code, objectif_jours, objectif_pct, createur)
  values (trim(p_nom), upper(substr(md5(gen_random_uuid()::text), 1, 8)), 15,
          case when p_objectif between 50 and 100 then p_objectif else 80 end, moi)
  returning * into c;
  insert into public.cercle_membres (cercle_id, user_id, pseudo) values (c.id, moi, public._pseudo_moi());
  return jsonb_build_object('id', c.id, 'nom', c.nom, 'code', c.code);
end; $function$
;
CREATE OR REPLACE FUNCTION public.creer_profil()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  insert into public.profils (id, email, telephone)
  values (new.id, new.email, case when new.phone is not null and new.phone <> '' then '+' || new.phone end)
  on conflict (id) do nothing;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.definir_parrain(p_code text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare moi uuid := auth.uid(); p uuid;
begin
  select user_id into p from public.codes_parrain where code = upper(trim(p_code));
  if moi is null or p is null or p = moi then return false; end if;
  insert into public.parrainages (filleul, parrain) values (moi, p) on conflict (filleul) do nothing;
  return true;
end; $function$
;
CREATE OR REPLACE FUNCTION public.demander_adhesion(p_cercle uuid, p_message text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare moi uuid := auth.uid(); lim integer := public._limite_appartenance(auth.uid());
begin
  if moi is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  if public.est_suspendu() then raise exception 'Compte suspendu' using errcode = '42501'; end if;
  if not exists (select 1 from public.cercles c where c.id = p_cercle and c.public and not c.masque
                 and public.formule_effective(c.createur) <> 'decouverte') then
    raise exception 'Ce cercle n''accepte pas de demandes' using errcode = '22023'; end if;
  if exists (select 1 from public.cercle_membres where cercle_id = p_cercle and user_id = moi) then
    raise exception 'Vous faites déjà partie de ce cercle' using errcode = '22023'; end if;
  if (select count(*) from public.cercle_membres where cercle_id = p_cercle) >= public._capacite_cercle(p_cercle) then
    raise exception 'Ce cercle est complet' using errcode = '22023'; end if;
  if lim is not null and (select count(*) from public.cercle_membres where user_id = moi) >= lim then
    raise exception '%', case when lim = 1 then 'La formule Découverte permet un cercle : passez à Essentiel pour en rejoindre jusqu''à 5'
                              else 'Vous faites déjà partie de 5 cercles : passez à Investisseur pour en rejoindre davantage' end using errcode = '22023';
  end if;
  if (select count(*) from public.cercle_demandes where user_id = moi and statut = 'en_attente') >= public._demandes_max(moi) then
    raise exception 'Vous avez déjà % demande(s) en attente : attendez une réponse ou annulez-en une', public._demandes_max(moi) using errcode = '22023';
  end if;
  insert into public.cercle_demandes (cercle_id, user_id, message) values (p_cercle, moi, nullif(trim(left(coalesce(p_message, ''), 160)), ''));
exception when unique_violation then
  raise exception 'Votre demande pour ce cercle est déjà envoyée' using errcode = '22023';
end; $function$
;
CREATE OR REPLACE FUNCTION public.demandes_recues()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'cercle_id', d.cercle_id, 'cercle', c.nom, 'pseudo', public._pseudo(d.user_id),
           'message', d.message, 'cree_le', d.cree_le) order by d.cree_le), '[]'::jsonb)
  from public.cercle_demandes d join public.cercles c on c.id = d.cercle_id
  where c.createur = auth.uid() and d.statut = 'en_attente';
$function$
;
CREATE OR REPLACE FUNCTION public.donner_avis(p_note integer, p_commentaire text, p_publication boolean, p_ville text DEFAULT NULL::text, p_recommandation integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  moi uuid := auth.uid();
  txt text := nullif(trim(coalesce(p_commentaire, '')), '');
  v   text := nullif(trim(coalesce(p_ville, '')), '');
  nom text;
  st  text;
begin
  if moi is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  if public.est_suspendu() then raise exception 'Compte suspendu' using errcode = '42501'; end if;
  if p_note is null or p_note not between 1 and 5 then raise exception 'La note doit être comprise entre 1 et 5' using errcode = '22023'; end if;
  if length(txt) > 400 then raise exception 'Commentaire trop long (400 caractères au plus)' using errcode = '22023'; end if;
  if length(v) > 40 then raise exception 'Ville trop longue' using errcode = '22023'; end if;
  if p_recommandation is not null and p_recommandation not between 0 and 10 then
    raise exception 'La recommandation doit être comprise entre 0 et 10' using errcode = '22023'; end if;
  select nullif(trim(coalesce(p.prenom, '')), '') || coalesce(' ' || upper(left(nullif(trim(p.nom), ''), 1)) || '.', '')
    into nom from public.profils p where p.id = moi;
  -- Publication seulement avec accord et un vrai commentaire ; sinon l'avis reste privé (il compte dans la moyenne)
  st := case when coalesce(p_publication, false) and length(coalesce(txt, '')) >= 20 and nom is not null then 'en_attente' else 'prive' end;
  insert into public.avis (user_id, note, commentaire, publication, nom_affiche, ville, statut, recommandation)
  values (moi, p_note, txt, coalesce(p_publication, false), nom, v, st, p_recommandation)
  on conflict (user_id) do update set
    note = excluded.note, commentaire = excluded.commentaire, publication = excluded.publication,
    recommandation = coalesce(excluded.recommandation, avis.recommandation),
    nom_affiche = excluded.nom_affiche, ville = excluded.ville, statut = excluded.statut,
    mis_en_avant = false, motif_refus = null, modifie_le = now(), modere_le = null, modere_par = null;
  return jsonb_build_object('statut', st, 'nom_affiche', nom);
end;
$function$
;
CREATE OR REPLACE FUNCTION public.encourager_cercle(p_cercle uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists (select 1 from public.cercle_membres m where m.cercle_id = p_cercle and m.user_id = auth.uid()) then
    raise exception 'Vous ne faites pas partie de ce cercle';
  end if;
  insert into public.cercle_encouragements (cercle_id, de) values (p_cercle, auth.uid()) on conflict do nothing;
end; $function$
;
CREATE OR REPLACE FUNCTION public.envoyer_message(p jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_type text := coalesce(p->>'type', 'contact');
  v_msg  text := btrim(coalesce(p->>'message', ''));
  v_coord text := nullif(btrim(coalesce(p->>'coordonnee', '')), '');
  v_h jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  v_ip text := btrim(split_part(coalesce(v_h->>'cf-connecting-ip', v_h->>'x-real-ip', v_h->>'x-forwarded-for', ''), ',', 1));
  v_emp text := case when v_ip = '' then null else md5('bafibourse:' || v_ip) end;
  v_id bigint;
begin
  if coalesce(p->>'site', '') <> '' then return 0; end if;                     -- champ piège rempli : un robot
  if v_type not in ('contact', 'probleme', 'idee', 'avis_rapide') then raise exception 'Type de message inconnu'; end if;
  if length(v_msg) < 2 then raise exception 'Votre message est vide'; end if;
  if v_type = 'contact' and auth.uid() is null and v_coord is null then
    raise exception 'Indiquez un e-mail ou un numéro WhatsApp pour que nous puissions vous répondre';
  end if;
  if v_coord is not null and v_coord !~ '^([^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+|\+?[0-9 ().-]{8,20})$' then
    raise exception 'E-mail ou numéro WhatsApp non valide';
  end if;
  -- limites : 5 par heure par personne (compte, coordonnée ou IP), 300 par heure en tout
  if (select count(*) from public.messages_contact m where m.cree_le > now() - interval '1 hour'
        and ((auth.uid() is not null and m.user_id = auth.uid()) or (v_coord is not null and m.coordonnee = v_coord)
             or (v_emp is not null and m.ip_empreinte = v_emp))) >= 5
     or (select count(*) from public.messages_contact m where m.cree_le > now() - interval '1 hour') >= 300 then
    raise exception 'Trop de messages envoyés : réessayez dans une heure';
  end if;
  insert into public.messages_contact (type, theme, sujet, nom, coordonnee, message, ecran, version, appareil, depuis, user_id, ip_empreinte)
  values (v_type, left(p->>'theme', 40), left(p->>'sujet', 120), left(p->>'nom', 80), left(v_coord, 120), left(v_msg, 3000),
          left(p->>'ecran', 80), left(p->>'version', 40), left(p->>'appareil', 200),
          case when p->>'depuis' in ('vitrine', 'connexion', 'application') then p->>'depuis' else null end, auth.uid(), v_emp)
  returning id into v_id;
  return v_id;
end; $function$
;

-- ===== copie_prod_06_fonctions_d =====
set check_function_bodies = off;
CREATE OR REPLACE FUNCTION public.epargne_envoyer_sgi(p_date date, p_montant numeric)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if coalesce(p_montant, 0) <= 0 then raise exception 'Indiquez un montant positif' using errcode = '22023'; end if;
  if p_date is null or p_date > current_date then raise exception 'La date ne peut pas être dans le futur' using errcode = '22023'; end if;
  if p_montant > public._epargne_solde() then
    raise exception 'Vous n''avez que % F mis de côté', public._epargne_solde() using errcode = '22023';
  end if;
  insert into public.coffre_mouvements (date, type, montant, source)
  values (p_date, 'TRANSFERT', p_montant, '')
  on conflict (user_id, date, type, source) do update set montant = public.coffre_mouvements.montant + excluded.montant;
  insert into public.operations (date, type, montant, note) values (p_date, 'DEPOT', p_montant, 'Depuis mon épargne');
end;
$function$
;
CREATE OR REPLACE FUNCTION public.epargne_mouvement(p_date date, p_type text, p_montant numeric, p_source text DEFAULT ''::text, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  if p_type not in ('VERSEMENT', 'RETRAIT') then
    raise exception 'Type inconnu : %', p_type using errcode = '22023';
  end if;
  if coalesce(p_montant, 0) <= 0 then raise exception 'Indiquez un montant positif' using errcode = '22023'; end if;
  if p_date is null or p_date > current_date then raise exception 'La date ne peut pas être dans le futur' using errcode = '22023'; end if;
  if p_type = 'RETRAIT' and p_montant > public._epargne_solde() then
    raise exception 'Vous n''avez que % F mis de côté', public._epargne_solde() using errcode = '22023';
  end if;
  insert into public.coffre_mouvements (date, type, montant, source, note)
  values (p_date, p_type, p_montant, case when p_type = 'VERSEMENT' then coalesce(p_source, '') else '' end, nullif(trim(p_note), ''))
  on conflict (user_id, date, type, source) do update set montant = public.coffre_mouvements.montant + excluded.montant;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.epargne_resumes(p_jour date DEFAULT CURRENT_DATE)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_object_agg(u.user_id::text, jsonb_build_object(
           'solde', u.solde, 'verse', u.verse, 'verse_le_jour', u.jour,
           'dates', (select coalesce(jsonb_agg(distinct m.date), '[]'::jsonb) from public.coffre_mouvements m
                     where m.user_id = u.user_id and m.type = 'VERSEMENT' and m.date > p_jour - 400),
           'plan', (select to_jsonb(p) - 'user_id' from public.coffre_plans p where p.user_id = u.user_id))), '{}'::jsonb)
  from (select user_id,
               sum(case when type = 'VERSEMENT' then montant else -montant end) as solde,
               coalesce(sum(montant) filter (where type = 'VERSEMENT'), 0) as verse,
               bool_or(type = 'VERSEMENT' and date = p_jour) as jour
        from public.coffre_mouvements group by user_id
        union all
        select p.user_id, 0, 0, false from public.coffre_plans p
        where not exists (select 1 from public.coffre_mouvements m where m.user_id = p.user_id)) u;
$function$
;
CREATE OR REPLACE FUNCTION public.est_suspendu()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ select coalesce((select suspendu from public.profils where id = auth.uid()), false); $function$
;
CREATE OR REPLACE FUNCTION public.formule_effective(p_user uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((select a.formule from public.abonnements a where a.user_id = p_user and (a.fin is null or a.fin > now())), 'decouverte');
$function$
;
CREATE OR REPLACE FUNCTION public.has_permission(p text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.user_roles ur
    join public.role_permissions rp on rp.role = ur.role
    where ur.user_id = auth.uid()
      and (ur.expire_le is null or ur.expire_le > now())
      and rp.permission = p
  );
$function$
;
CREATE OR REPLACE FUNCTION public.ma_formule()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare moi uuid := auth.uid(); f text; a public.abonnements; u public.usage_mensuel; c public.credits; code text;
begin
  if moi is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  insert into public.abonnements (user_id, formule, fin, essai, source)
  values (moi, 'essentiel', now() + interval '14 days', true, 'essai') on conflict (user_id) do nothing;
  insert into public.codes_parrain (user_id, code) values (moi, upper(substr(md5(moi::text || 'bafi'), 1, 8))) on conflict (user_id) do nothing;
  select * into a from public.abonnements where user_id = moi;
  f := public.formule_effective(moi);
  select * into u from public.usage_mensuel where user_id = moi and mois = to_char(now(), 'YYYY-MM');
  select * into c from public.credits where user_id = moi and (expire_le is null or expire_le > now());
  select cp.code into code from public.codes_parrain cp where cp.user_id = moi;
  return jsonb_build_object('formule', f, 'souscrite', a.formule, 'fin', a.fin, 'essai', a.essai and f <> 'decouverte',
    'quotas', public._quotas(f, moi),
    'usage', jsonb_build_object('questions', coalesce(u.questions, 0), 'approfondies', coalesce(u.approfondies, 0), 'pages', coalesce(u.pages, 0)),
    'credits', jsonb_build_object('questions', coalesce(c.questions, 0), 'pages', coalesce(c.pages, 0)),
    'code_parrain', code,
    'filleuls', (select count(*) from public.parrainages p where p.parrain = moi),
    'demande', (select jsonb_build_object('objet', d.objet, 'cree_le', d.cree_le) from public.abonnement_demandes d
                where d.user_id = moi and d.statut = 'en_attente' order by d.cree_le desc limit 1));
end; $function$
;
CREATE OR REPLACE FUNCTION public.maj_modifie_le()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.modifie_le = now();
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.mes_cercles()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', c.id, 'nom', c.nom, 'code', c.code, 'objectif_jours', c.objectif_jours, 'objectif_pct', c.objectif_pct, 'createur', c.createur = auth.uid(),
           'public', c.public, 'presentation', c.presentation, 'masque', c.masque, 'capacite', public._capacite_cercle(c.id),
           'demandes', case when c.createur = auth.uid() then (select count(*) from public.cercle_demandes d where d.cercle_id = c.id and d.statut = 'en_attente') else 0 end,
           'jai_encourage', exists (select 1 from public.cercle_encouragements x where x.cercle_id = c.id and x.de = auth.uid() and x.jour = current_date),
           'bravos', (select coalesce(jsonb_agg(m2.pseudo), '[]'::jsonb) from public.cercle_encouragements x
                      join public.cercle_membres m2 on m2.cercle_id = x.cercle_id and m2.user_id = x.de
                      where x.cercle_id = c.id and x.jour = current_date and x.de <> auth.uid()),
           'membres', (select coalesce(jsonb_agg(jsonb_build_object(
                          'pseudo', m.pseudo, 'moi', m.user_id = auth.uid(),
                          'serie', coalesce(e.serie, 0), 'unite', coalesce(e.unite, 'jour'), 'record', coalesce(e.record, 0),
                          'jours_mois', case when e.mois = to_char(now(), 'YYYY-MM') then e.jours_mois else 0 end,
                          'tenues', case when e.mois = to_char(now(), 'YYYY-MM') then e.tenues_mois else 0 end,
                          'attendues', case when e.mois = to_char(now(), 'YYYY-MM') then e.attendues_mois else 0 end,
                          'regularite', e.regularite, 'maj_le', e.maj_le,
                          -- pays (drapeau) : seulement un code ISO à 2 lettres, et jamais si le membre l'a masqué
                          'pays', case when coalesce(p.pays_cache, false) or p.pays !~ '^[A-Z]{2}$' then null else p.pays end)
                        order by case when e.mois = to_char(now(), 'YYYY-MM') and e.attendues_mois > 0
                                      then e.tenues_mois::numeric / e.attendues_mois else 0 end desc, coalesce(e.serie, 0) desc, m.rejoint_le), '[]'::jsonb)
                       from public.cercle_membres m left join public.epargne_publique e on e.user_id = m.user_id
                       left join public.profils p on p.id = m.user_id
                       where m.cercle_id = c.id)) order by c.cree_le), '[]'::jsonb)
  from public.cercles c
  where exists (select 1 from public.cercle_membres m where m.cercle_id = c.id and m.user_id = auth.uid());
$function$
;
CREATE OR REPLACE FUNCTION public.mes_demandes()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'cercle_id', d.cercle_id, 'nom', c.nom, 'cree_le', d.cree_le) order by d.cree_le desc), '[]'::jsonb)
  from public.cercle_demandes d join public.cercles c on c.id = d.cercle_id
  where d.user_id = auth.uid() and d.statut = 'en_attente';
$function$
;
CREATE OR REPLACE FUNCTION public.mfa_ok()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'; $function$
;
CREATE OR REPLACE FUNCTION public.mode_recommandation()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((select valeur #>> '{}' from public.parametres_moteur where cle = 'mode_recommandation'), 'proposition');
$function$
;
CREATE OR REPLACE FUNCTION public.mon_epargne()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'plan', (select to_jsonb(p) - 'user_id' from public.coffre_plans p where p.user_id = auth.uid()),
    'totaux', (select jsonb_build_object(
                 'verse',  coalesce(sum(montant) filter (where type = 'VERSEMENT'), 0),
                 'envoye', coalesce(sum(montant) filter (where type = 'TRANSFERT'), 0),
                 'retire', coalesce(sum(montant) filter (where type = 'RETRAIT'), 0))
               from public.coffre_mouvements where user_id = auth.uid()),
    'mouvements', coalesce((select jsonb_agg(to_jsonb(m) - 'user_id' order by m.date desc, m.id desc)
                            from public.coffre_mouvements m
                            where m.user_id = auth.uid() and m.date > current_date - 200), '[]'::jsonb),
    'seuil', public.seuil_investissement());
$function$
;
CREATE OR REPLACE FUNCTION public.nettoyer_numeros_en_attente()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  update auth.users
     set phone_change = '', phone_change_token = ''
   where coalesce(phone_change, '') <> ''
     and (phone_change_sent_at is null or phone_change_sent_at < now() - interval '15 minutes');
  delete from auth.one_time_tokens
   where token_type = 'phone_change_token'
     and created_at < (now() at time zone 'utc') - interval '15 minutes';
end $function$
;
CREATE OR REPLACE FUNCTION public.publier_cercle(p_cercle uuid, p_public boolean, p_presentation text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare moi uuid := auth.uid();
begin
  if not exists (select 1 from public.cercles where id = p_cercle and createur = moi) then
    raise exception 'Seul le créateur du cercle peut changer ce réglage' using errcode = '42501'; end if;
  if p_public and public.formule_effective(moi) = 'decouverte' then
    raise exception 'Publier un cercle est disponible avec la formule Essentiel' using errcode = '22023'; end if;
  update public.cercles set public = p_public, presentation = nullif(trim(left(coalesce(p_presentation, ''), 160)), '') where id = p_cercle;
  if not p_public then
    update public.cercle_demandes set statut = 'refusee', traite_le = now() where cercle_id = p_cercle and statut = 'en_attente';
  end if;
  return jsonb_build_object('public', p_public, 'capacite', public._capacite_cercle(p_cercle));
end; $function$
;
CREATE OR REPLACE FUNCTION public.publier_etats_financiers(p_lignes jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n integer;
begin
  delete from public.etats_financiers;
  insert into public.etats_financiers (code, exercice, poste, valeur, statut, url)
  select x->>'code', (x->>'exercice')::int, x->>'poste', nullif(x->>'valeur', '')::numeric, x->>'statut', x->>'url'
  from jsonb_array_elements(coalesce(p_lignes, '[]'::jsonb)) x
  on conflict (code, exercice, poste) do nothing;
  get diagnostics n = row_count;
  return n;
end; $function$
;
CREATE OR REPLACE FUNCTION public.publier_proposition_ia(p jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare i bigint;
begin
  -- une seule proposition en attente par document : la plus récente remplace l'ancienne
  delete from public.propositions_ia where code = p->>'code' and exercice = (p->>'exercice')::integer and statut = 'a_valider';
  insert into public.propositions_ia (code, exercice, postes, liasse, controles, unite, remarques, modele, cout_usd, document)
  values (p->>'code', (p->>'exercice')::integer, coalesce(p->'postes', '{}'::jsonb), p->'liasse', coalesce(p->'controles', '{}'::jsonb),
          p->>'unite', left(p->>'remarques', 1000), p->>'modele', coalesce((p->>'cout_usd')::numeric, 0), p->>'document')
  returning id into i;
  return i;
end; $function$
;
CREATE OR REPLACE FUNCTION public.publier_resume_notation(p jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare i bigint;
begin
  insert into public.resumes_notations (code, agence, periode, plus, moins, lu, url, modele, cout_usd)
  values (p->>'code', p->>'agence', p->>'periode', coalesce(p->'plus', '[]'::jsonb), coalesce(p->'moins', '[]'::jsonb),
          p->'lu', p->>'url', p->>'modele', coalesce((p->>'cout_usd')::numeric, 0))
  on conflict (code, agence, periode) do nothing
  returning id into i;
  return i;
end; $function$
;
CREATE OR REPLACE FUNCTION public.purger_propositions(p_jours integer DEFAULT 30)
 RETURNS integer
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with a_garder as (
    select user_id, max(date) as date from public.propositions group by user_id, date_trunc('month', date)
  ), sup as (
    delete from public.propositions p
    where p.date < current_date - greatest(p_jours, 7)
      and not exists (select 1 from a_garder g where g.user_id = p.user_id and g.date = p.date)
    returning 1
  )
  select count(*)::integer from sup;
$function$
;
CREATE OR REPLACE FUNCTION public.quitter_cercle(p_cercle uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  delete from public.cercle_membres where cercle_id = p_cercle and user_id = auth.uid();
  delete from public.cercles c where c.id = p_cercle and not exists (select 1 from public.cercle_membres m where m.cercle_id = c.id);
end; $function$
;
CREATE OR REPLACE FUNCTION public.rejoindre_cercle(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare moi uuid := auth.uid(); c public.cercles;
begin
  if moi is null then raise exception 'Connexion requise' using errcode = '42501'; end if;
  if public.est_suspendu() then raise exception 'Compte suspendu' using errcode = '42501'; end if;
  select * into c from public.cercles where code = upper(trim(p_code));
  if not found then raise exception 'Code d''invitation inconnu : vérifiez-le auprès de la personne qui vous a invité' using errcode = 'P0002'; end if;
  if exists (select 1 from public.cercle_membres where cercle_id = c.id and user_id = moi) then
    return jsonb_build_object('id', c.id, 'nom', c.nom, 'deja', true); end if;
  if (select count(*) from public.cercle_membres where cercle_id = c.id) >= 12 then
    raise exception 'Ce cercle est complet (12 membres au plus)' using errcode = '22023'; end if;
  if (select count(*) from public.cercle_membres where user_id = moi) >= 5 then
    raise exception 'Vous faites déjà partie de 5 cercles : c''est le maximum' using errcode = '22023'; end if;
  insert into public.cercle_membres (cercle_id, user_id, pseudo) values (c.id, moi, public._pseudo_moi());
  return jsonb_build_object('id', c.id, 'nom', c.nom, 'deja', false);
end; $function$
;
CREATE OR REPLACE FUNCTION public.rendre_rescan(p_id bigint, p_resultat text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  update public.rescan_demandes set statut = 'traitee', resultat = left(p_resultat, 300), traite_le = now() where id = p_id;
$function$
;
CREATE OR REPLACE FUNCTION public.repondre_demande(p_id bigint, p_accepter boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare d public.cercle_demandes;
begin
  select dd.* into d from public.cercle_demandes dd join public.cercles c on c.id = dd.cercle_id
  where dd.id = p_id and dd.statut = 'en_attente' and c.createur = auth.uid() for update of dd;
  if not found then raise exception 'Demande introuvable ou déjà traitée' using errcode = 'P0002'; end if;
  if p_accepter then
    insert into public.cercle_membres (cercle_id, user_id, pseudo) values (d.cercle_id, d.user_id, coalesce(public._pseudo(d.user_id), 'Membre'));
  end if;
  update public.cercle_demandes set statut = case when p_accepter then 'acceptee' else 'refusee' end, traite_le = now() where id = p_id;
end; $function$
;
CREATE OR REPLACE FUNCTION public.seuil_investissement()
 RETURNS numeric
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$ select coalesce((select (valeur #>> '{}')::numeric from public.parametres_moteur where cle = 'seuil_investissement_fcfa'), 100000); $function$
;
CREATE OR REPLACE FUNCTION public.signaler_cercle(p_cercle uuid, p_motif text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  insert into public.cercle_signalements (cercle_id, user_id, motif) values (p_cercle, auth.uid(), left(p_motif, 200))
  on conflict (cercle_id, user_id) do nothing;
$function$
;
CREATE OR REPLACE FUNCTION public.stats_publiques()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce((select jsonb_build_object('date', date, 'nb_actions', nb_actions,
                                             'nb_obligations', nb_obligations, 'nb_opcvm', nb_opcvm)
                   from public.seances order by date desc limit 1), '{}'::jsonb);
$function$
;
CREATE OR REPLACE FUNCTION public.suivre_identifiants()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if new.phone is distinct from old.phone and new.phone is not null and new.phone <> '' then
    update public.profils set telephone = '+' || new.phone where id = new.id;
  end if;
  if new.email is distinct from old.email and new.email is not null and new.email <> '' then
    update public.profils set email = new.email where id = new.id;
  end if;
  return new;
end $function$
;
CREATE OR REPLACE FUNCTION public.synchroniser_anomalies(p_lignes jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n_new integer; n_res integer;
begin
  create temporary table _vues on commit drop as
    select distinct on (x->>'cle') x->>'cle' as cle, x->>'domaine' as domaine, x->>'code' as code, x->>'champ' as champ,
           nullif(x->>'valeur', '')::numeric as valeur, x->>'detail' as detail, coalesce(x->>'gravite', 'moyenne') as gravite, x->>'ref' as ref
    from jsonb_array_elements(coalesce(p_lignes, '[]'::jsonb)) x where x->>'cle' is not null;
  select count(*) into n_new from _vues v where not exists (select 1 from public.anomalies_donnees a where a.cle = v.cle);
  insert into public.anomalies_donnees (cle, domaine, code, champ, valeur, detail, gravite, ref)
  select cle, domaine, code, champ, valeur, detail, gravite, ref from _vues
  on conflict (cle) do update set valeur = excluded.valeur, detail = excluded.detail, gravite = excluded.gravite, vu_le = now(),
    statut = case when public.anomalies_donnees.statut = 'resolue' then 'ouverte' else public.anomalies_donnees.statut end;
  -- une anomalie ouverte (ou corrigée) que le moteur ne voit plus est résolue
  update public.anomalies_donnees a set statut = 'resolue', traite_le = coalesce(a.traite_le, now())
  where a.statut in ('ouverte', 'corrigee') and not exists (select 1 from _vues v where v.cle = a.cle);
  get diagnostics n_res = row_count;
  return jsonb_build_object('nouvelles', n_new, 'resolues', n_res);
end; $function$
;

-- ===== copie_prod_07_vue_declencheurs_rls =====
set search_path = public, extensions;
create or replace view public.v_alertes_positions with (security_invoker=true) as  WITH pos AS (
         SELECT operations.user_id,
            operations.ticker,
            sum(
                CASE
                    WHEN (upper(operations.type) = 'ACHAT'::text) THEN (operations.quantite * _facteur_fract(operations.ticker, operations.date))
                    WHEN (upper(operations.type) ~~ 'VENTE%'::text) THEN ((- operations.quantite) * _facteur_fract(operations.ticker, operations.date))
                    ELSE (0)::numeric
                END) AS quantite,
            (sum(
                CASE
                    WHEN (upper(operations.type) = 'ACHAT'::text) THEN ((operations.quantite * operations.prix) + COALESCE(operations.frais, ((operations.quantite * operations.prix) * 0.013)))
                    ELSE (0)::numeric
                END) / NULLIF(sum(
                CASE
                    WHEN (upper(operations.type) = 'ACHAT'::text) THEN (operations.quantite * _facteur_fract(operations.ticker, operations.date))
                    ELSE (0)::numeric
                END), (0)::numeric)) AS prix_achat_moyen,
            min(operations.date) FILTER (WHERE (upper(operations.type) = 'ACHAT'::text)) AS premier_achat
           FROM operations
          WHERE ((upper(operations.type) = 'ACHAT'::text) OR (upper(operations.type) ~~ 'VENTE%'::text))
          GROUP BY operations.user_id, operations.ticker
        ), act AS (
         SELECT p.user_id,
            'ACTION'::text AS classe_actif,
            p.ticker,
            p.quantite,
            round(p.prix_achat_moyen, 2) AS prix_achat_moyen,
            d.date AS date_cours,
            d.cours AS dernier_cours,
            round((((d.cours / p.prix_achat_moyen) - (1)::numeric) * (100)::numeric), 2) AS perf_pct,
            round(s.plancher, 2) AS plancher,
            NULL::integer AS jours_echeance,
                CASE
                    WHEN (d.cours IS NULL) THEN 'INCONNU'::text
                    WHEN ((d.cours <= s.plancher) AND dv.recent) THEN 'INFO'::text
                    WHEN ((d.cours <= s.plancher) AND (COALESCE(d.cours_veille, d.cours) <= s.plancher)) THEN 'ROUGE'::text
                    WHEN (d.cours <= s.plancher) THEN 'ORANGE'::text
                    WHEN (lower(COALESCE(d.decision, ''::text)) ~~ '%vend%'::text) THEN 'ORANGE'::text
                    WHEN (d.cours <= (s.plancher * 1.05)) THEN 'JAUNE'::text
                    WHEN ((pi.objectif IS NOT NULL) AND (d.cours >= pi.objectif)) THEN 'VERT'::text
                    ELSE 'OK'::text
                END AS alerte,
                CASE
                    WHEN (d.cours IS NULL) THEN 'Aucun cours disponible'::text
                    WHEN ((d.cours <= s.plancher) AND dv.recent) THEN 'Sous le plancher juste après un détachement de dividende : baisse mécanique, pas un signal de vente'::text
                    WHEN ((d.cours <= s.plancher) AND (COALESCE(d.cours_veille, d.cours) <= s.plancher)) THEN format('Deux clôtures sous le plancher (%s) : sortie à examiner'::text, round(s.plancher, 0))
                    WHEN (d.cours <= s.plancher) THEN format('Clôture sous le plancher (%s) : à confirmer à la prochaine séance'::text, round(s.plancher, 0))
                    WHEN (lower(COALESCE(d.decision, ''::text)) ~~ '%vend%'::text) THEN 'Le moteur recommande désormais de vendre'::text
                    WHEN (d.cours <= (s.plancher * 1.05)) THEN format('Moins de 5 %% au-dessus du plancher (%s) : vigilance'::text, round(s.plancher, 0))
                    WHEN ((pi.objectif IS NOT NULL) AND (d.cours >= pi.objectif)) THEN format('Objectif atteint (%s) : prise de bénéfice partielle possible'::text, round(pi.objectif, 0))
                    ELSE 'Rien à signaler'::text
                END AS motif
           FROM (((((pos p
             LEFT JOIN LATERAL ( SELECT (a.stop / _facteur_fract(p.ticker, a.date)) AS stop,
                    (a.objectif / _facteur_fract(p.ticker, a.date)) AS objectif
                   FROM actions_analyse a
                  WHERE (a.code = p.ticker)
                  ORDER BY (abs((a.date - p.premier_achat))), a.date
                 LIMIT 1) pi ON (true))
             LEFT JOIN LATERAL ( SELECT a.date,
                    a.cours,
                    a.decision,
                    ( SELECT (a2.cours / _facteur_fract(p.ticker, a2.date))
                           FROM actions_analyse a2
                          WHERE ((a2.code = p.ticker) AND (a2.date < a.date))
                          ORDER BY a2.date DESC
                         LIMIT 1) AS cours_veille
                   FROM actions_analyse a
                  WHERE (a.code = p.ticker)
                  ORDER BY a.date DESC
                 LIMIT 1) d ON (true))
             LEFT JOIN LATERAL ( SELECT max((a.cours / _facteur_fract(p.ticker, a.date))) AS plus_haut
                   FROM actions_analyse a
                  WHERE ((a.code = p.ticker) AND (a.date >= p.premier_achat) AND ((a.cours / _facteur_fract(p.ticker, a.date)) <= ((3)::numeric * COALESCE(d.cours, a.cours))))) h ON (true))
             LEFT JOIN LATERAL ( SELECT (EXISTS ( SELECT 1
                           FROM evenements_titres e
                          WHERE ((e.code = p.ticker) AND (e.type = 'DIVIDENDE'::text) AND ((e.date >= (d.date - 5)) AND (e.date <= d.date))))) AS recent) dv ON (true))
             CROSS JOIN LATERAL ( SELECT GREATEST((
                        CASE
                            WHEN ((d.cours > (0)::numeric) AND (p.prix_achat_moyen > ((3)::numeric * d.cours))) THEN (p.prix_achat_moyen / round((p.prix_achat_moyen / d.cours)))
                            ELSE p.prix_achat_moyen
                        END * 0.85), (COALESCE(h.plus_haut, (0)::numeric) * 0.85)) AS plancher) s)
          WHERE ((p.quantite > (0)::numeric) AND (EXISTS ( SELECT 1
                   FROM actions_analyse x
                  WHERE (x.code = p.ticker))))
        ), obl AS (
         SELECT p.user_id,
            'OBLIGATION'::text AS text,
            p.ticker,
            p.quantite,
            round(p.prix_achat_moyen, 2) AS round,
            n.date,
            n.px,
            round((((n.px / NULLIF(i.px, (0)::numeric)) - (1)::numeric) * (100)::numeric), 2) AS round,
            NULL::numeric AS "numeric",
            (n.echeance - CURRENT_DATE) AS "?column?",
                CASE
                    WHEN (n.px IS NULL) THEN 'INCONNU'::text
                    WHEN (n.px <= (i.px * 0.95)) THEN 'ORANGE'::text
                    WHEN ((i.rdt > (0)::numeric) AND (n.rdt >= (i.rdt * 1.25))) THEN 'ORANGE'::text
                    WHEN (lower(COALESCE(n.decision, ''::text)) ~~ '%vend%'::text) THEN 'ORANGE'::text
                    WHEN ((n.echeance - CURRENT_DATE) <= 90) THEN 'BLEU'::text
                    WHEN (ev.date IS NOT NULL) THEN 'INFO'::text
                    WHEN (n.px <= (i.px * 0.97)) THEN 'JAUNE'::text
                    ELSE 'OK'::text
                END AS "case",
                CASE
                    WHEN (n.px IS NULL) THEN 'Aucun prix disponible'::text
                    WHEN (n.px <= (i.px * 0.95)) THEN format('Prix en baisse de %s %% depuis l''achat : vérifier la santé de l''émetteur'::text, round((abs(((n.px / i.px) - (1)::numeric)) * (100)::numeric), 1))
                    WHEN ((i.rdt > (0)::numeric) AND (n.rdt >= (i.rdt * 1.25))) THEN format('Rendement actuariel en forte hausse (%s → %s) : le marché doute peut-être de l''émetteur'::text, round(i.rdt, 2), round(n.rdt, 2))
                    WHEN (lower(COALESCE(n.decision, ''::text)) ~~ '%vend%'::text) THEN 'Le moteur recommande désormais de vendre'::text
                    WHEN ((n.echeance - CURRENT_DATE) <= 90) THEN format('Échéance dans %s jours : préparer le réinvestissement'::text, (n.echeance - CURRENT_DATE))
                    WHEN (ev.date IS NOT NULL) THEN format('%s prévu le %s'::text, initcap(ev.type), to_char((ev.date)::timestamp with time zone, 'DD/MM/YYYY'::text))
                    WHEN (n.px <= (i.px * 0.97)) THEN format('Légère baisse du prix (%s %%) : à surveiller'::text, round((abs(((n.px / i.px) - (1)::numeric)) * (100)::numeric), 1))
                    ELSE 'Rien à signaler'::text
                END AS "case"
           FROM (((pos p
             LEFT JOIN LATERAL ( SELECT a.date,
                    COALESCE(a.cours, a.prix) AS px,
                    a.rendement_actuariel AS rdt,
                    a.echeance,
                    a.decision
                   FROM obligations_analyse a
                  WHERE (a.code = p.ticker)
                  ORDER BY a.date DESC
                 LIMIT 1) n ON (true))
             LEFT JOIN LATERAL ( SELECT COALESCE(a.cours, a.prix) AS px,
                    a.rendement_actuariel AS rdt
                   FROM obligations_analyse a
                  WHERE (a.code = p.ticker)
                  ORDER BY (abs((a.date - p.premier_achat))), a.date
                 LIMIT 1) i ON (true))
             LEFT JOIN LATERAL ( SELECT e.type,
                    e.date
                   FROM evenements_titres e
                  WHERE ((e.code = p.ticker) AND (e.type = ANY (ARRAY['COUPON'::text, 'AMORTISSEMENT'::text])) AND ((e.date >= CURRENT_DATE) AND (e.date <= (CURRENT_DATE + 30))))
                  ORDER BY e.date
                 LIMIT 1) ev ON (true))
          WHERE ((p.quantite > (0)::numeric) AND (EXISTS ( SELECT 1
                   FROM obligations_analyse x
                  WHERE (x.code = p.ticker))) AND (NOT (EXISTS ( SELECT 1
                   FROM actions_analyse x
                  WHERE (x.code = p.ticker)))))
        ), opc AS (
         SELECT p.user_id,
            'OPCVM'::text AS text,
            p.ticker,
            p.quantite,
            round(p.prix_achat_moyen, 2) AS round,
            n.date_vl,
            n.vl,
            round((((n.vl / NULLIF(i.vl, (0)::numeric)) - (1)::numeric) * (100)::numeric), 2) AS round,
            NULL::numeric AS "numeric",
            NULL::integer AS int4,
                CASE
                    WHEN (n.vl IS NULL) THEN 'INCONNU'::text
                    WHEN (n.date_vl < (CURRENT_DATE - 15)) THEN 'GRIS'::text
                    WHEN (n.vl <= (m.vl_max * ((1)::numeric - t.seuil))) THEN 'ORANGE'::text
                    WHEN (lower(COALESCE(n.decision, ''::text)) ~~ '%vend%'::text) THEN 'ORANGE'::text
                    WHEN ((r.perf_annu IS NOT NULL) AND (r.perf_annu < (r.attendu - 0.02))) THEN 'JAUNE'::text
                    WHEN ((i.sharpe > (0)::numeric) AND (n.sharpe < (i.sharpe * 0.7))) THEN 'JAUNE'::text
                    WHEN ((i.volatilite > (0)::numeric) AND (n.volatilite > (i.volatilite * 1.3))) THEN 'JAUNE'::text
                    ELSE 'OK'::text
                END AS "case",
                CASE
                    WHEN (n.vl IS NULL) THEN 'Aucune valeur liquidative disponible'::text
                    WHEN (n.date_vl < (CURRENT_DATE - 15)) THEN format('Valeur liquidative non publiée depuis %s jours'::text, (CURRENT_DATE - n.date_vl))
                    WHEN (n.vl <= (m.vl_max * ((1)::numeric - t.seuil))) THEN format('Recul de %s %% depuis le plus haut (seuil de %s %% pour ce type de fonds)'::text, round((((1)::numeric - (n.vl / m.vl_max)) * (100)::numeric), 1), round((t.seuil * (100)::numeric), 0))
                    WHEN (lower(COALESCE(n.decision, ''::text)) ~~ '%vend%'::text) THEN 'Le moteur recommande désormais de vendre'::text
                    WHEN ((r.perf_annu IS NOT NULL) AND (r.perf_annu < (r.attendu - 0.02))) THEN format('Performance annualisée de %s %% contre %s %% attendus'::text, round((r.perf_annu * (100)::numeric), 1), round((r.attendu * (100)::numeric), 1))
                    WHEN ((i.sharpe > (0)::numeric) AND (n.sharpe < (i.sharpe * 0.7))) THEN 'Qualité en baisse : ratio de Sharpe en net recul'::text
                    WHEN ((i.volatilite > (0)::numeric) AND (n.volatilite > (i.volatilite * 1.3))) THEN 'Qualité en baisse : volatilité en nette hausse'::text
                    ELSE 'Rien à signaler'::text
                END AS "case"
           FROM (((((pos p
             LEFT JOIN LATERAL ( SELECT a.vl,
                    a.date_vl,
                    a.volatilite,
                    a.sharpe,
                    a.rendement_attendu,
                    a.decision,
                    a.classe
                   FROM opcvm_analyse a
                  WHERE (a.code = p.ticker)
                  ORDER BY a.date DESC
                 LIMIT 1) n ON (true))
             LEFT JOIN LATERAL ( SELECT a.vl,
                    a.volatilite,
                    a.sharpe
                   FROM opcvm_analyse a
                  WHERE (a.code = p.ticker)
                  ORDER BY (abs((a.date - p.premier_achat))), a.date
                 LIMIT 1) i ON (true))
             LEFT JOIN LATERAL ( SELECT max(a.vl) AS vl_max
                   FROM opcvm_analyse a
                  WHERE ((a.code = p.ticker) AND (a.date >= p.premier_achat))) m ON (true))
             CROSS JOIN LATERAL ( SELECT
                        CASE
                            WHEN (lower(COALESCE(n.classe, ''::text)) ~~ '%mon%'::text) THEN 0.02
                            WHEN (lower(COALESCE(n.classe, ''::text)) ~~ '%oblig%'::text) THEN 0.05
                            WHEN (lower(COALESCE(n.classe, ''::text)) ~~ '%action%'::text) THEN 0.10
                            ELSE 0.07
                        END AS seuil) t)
             CROSS JOIN LATERAL ( SELECT
                        CASE
                            WHEN (((CURRENT_DATE - p.premier_achat) >= 180) AND (i.vl > (0)::numeric)) THEN (power((n.vl / i.vl), (365.0 / ((CURRENT_DATE - p.premier_achat))::numeric)) - (1)::numeric)
                            ELSE NULL::numeric
                        END AS perf_annu,
                        CASE
                            WHEN (n.rendement_attendu > (1)::numeric) THEN (n.rendement_attendu / (100)::numeric)
                            ELSE n.rendement_attendu
                        END AS attendu) r)
          WHERE ((p.quantite > (0)::numeric) AND (EXISTS ( SELECT 1
                   FROM opcvm_analyse x
                  WHERE (x.code = p.ticker))) AND (NOT (EXISTS ( SELECT 1
                   FROM actions_analyse x
                  WHERE (x.code = p.ticker)))) AND (NOT (EXISTS ( SELECT 1
                   FROM obligations_analyse x
                  WHERE (x.code = p.ticker)))))
        ), inc AS (
         SELECT p.user_id,
            'INCONNU'::text AS text,
            p.ticker,
            p.quantite,
            round(p.prix_achat_moyen, 2) AS round,
            NULL::date AS date,
            NULL::numeric AS "numeric",
            NULL::numeric AS "numeric",
            NULL::numeric AS "numeric",
            NULL::integer AS int4,
            'INCONNU'::text AS "?column?",
            'Titre introuvable dans les tables d''analyse'::text AS "?column?"
           FROM pos p
          WHERE ((p.quantite > (0)::numeric) AND (NOT (EXISTS ( SELECT 1
                   FROM actions_analyse x
                  WHERE (x.code = p.ticker)))) AND (NOT (EXISTS ( SELECT 1
                   FROM obligations_analyse x
                  WHERE (x.code = p.ticker)))) AND (NOT (EXISTS ( SELECT 1
                   FROM opcvm_analyse x
                  WHERE (x.code = p.ticker)))))
        )
 SELECT act.user_id,
    act.classe_actif,
    act.ticker,
    act.quantite,
    act.prix_achat_moyen,
    act.date_cours,
    act.dernier_cours,
    act.perf_pct,
    act.plancher,
    act.jours_echeance,
    act.alerte,
    act.motif
   FROM act
UNION ALL
 SELECT obl.user_id,
    obl.text AS classe_actif,
    obl.ticker,
    obl.quantite,
    obl.round AS prix_achat_moyen,
    obl.date AS date_cours,
    obl.px AS dernier_cours,
    obl.round_1 AS perf_pct,
    obl."numeric" AS plancher,
    obl."?column?" AS jours_echeance,
    obl."case" AS alerte,
    obl.case_1 AS motif
   FROM obl obl(user_id, text, ticker, quantite, round, date, px, round_1, "numeric", "?column?", "case", case_1)
UNION ALL
 SELECT opc.user_id,
    opc.text AS classe_actif,
    opc.ticker,
    opc.quantite,
    opc.round AS prix_achat_moyen,
    opc.date_vl AS date_cours,
    opc.vl AS dernier_cours,
    opc.round_1 AS perf_pct,
    opc."numeric" AS plancher,
    opc.int4 AS jours_echeance,
    opc."case" AS alerte,
    opc.case_1 AS motif
   FROM opc opc(user_id, text, ticker, quantite, round, date_vl, vl, round_1, "numeric", int4, "case", case_1)
UNION ALL
 SELECT inc.user_id,
    inc.text AS classe_actif,
    inc.ticker,
    inc.quantite,
    inc.round AS prix_achat_moyen,
    inc.date AS date_cours,
    inc."numeric" AS dernier_cours,
    inc.numeric_1 AS perf_pct,
    inc.numeric_2 AS plancher,
    inc.int4 AS jours_echeance,
    inc."?column?" AS alerte,
    inc."?column?_1" AS motif
   FROM inc inc(user_id, text, ticker, quantite, round, date, "numeric", numeric_1, numeric_2, int4, "?column?", "?column?_1");
CREATE TRIGGER a_l_inscription AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.creer_profil();
CREATE TRIGGER profils_modifie_le BEFORE UPDATE ON public.profils FOR EACH ROW EXECUTE FUNCTION public.maj_modifie_le();
CREATE TRIGGER limite_cercles BEFORE INSERT ON public.cercle_membres FOR EACH ROW EXECUTE FUNCTION public._limite_cercles();
CREATE TRIGGER prix_demande BEFORE INSERT ON public.abonnement_demandes FOR EACH ROW EXECUTE FUNCTION public._prix_demande();
CREATE TRIGGER limite_projets BEFORE INSERT ON public.budget_projets FOR EACH ROW EXECUTE FUNCTION public._limite_projets();
CREATE TRIGGER bafibot_garder_50 AFTER INSERT ON public.bafibot_messages FOR EACH ROW EXECUTE FUNCTION public.bafibot_garder_50();
CREATE TRIGGER suivre_identifiants AFTER UPDATE OF phone, email ON auth.users FOR EACH ROW EXECUTE FUNCTION public.suivre_identifiants();
do $$ declare t text; begin
  foreach t in array array['tarifs','quotas_formules','fractionnements','cercle_demandes','cercle_signalements','resumes_notations','propositions_ia','budget_profils','budget_mouvements','corrections_marche','parametres_moteur','traitements','coffre_plans','coffre_mouvements','user_roles','annonces','documents_legaux','avis_demandes','actions_analyse','opcvm_analyse','seances','obligations_analyse','messages_contact','indices','budget_lectures','cibles_profil','operations','propositions','anomalies_donnees','corrections_financieres','corrections_dividendes','etats_financiers','roles','permissions','role_permissions','rescan_demandes','bafibot_messages','audit_log','evenements_titres','bafibot_etat','sgi','gestionnaires_acces','tutoriel_evenements','profils','avis','notations_agences','push_abonnements','chiffres_communaute','rappels','budget_projets','cercles','cercle_membres','epargne_publique','cercle_encouragements','abonnement_demandes','abonnements','usage_mensuel','credits','parrainages','codes_parrain'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
create policy "tarifs publics" on public.tarifs as PERMISSIVE for SELECT to anon, authenticated using (actif);
create policy "quotas publics" on public.quotas_formules as PERMISSIVE for SELECT to anon, authenticated using (true);
create policy "fractionnements publics" on public.fractionnements as PERMISSIVE for SELECT to anon, authenticated using (true);
create policy "budget profil : la personne seule" on public.budget_profils as PERMISSIVE for ALL to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy "budget mouvements : la personne seule" on public.budget_mouvements as PERMISSIVE for ALL to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy "mon plan" on public.coffre_plans as PERMISSIVE for ALL to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check (((user_id = ( SELECT auth.uid() AS uid)) AND (NOT ( SELECT est_suspendu() AS est_suspendu))));
create policy "mes mouvements" on public.coffre_mouvements as PERMISSIVE for ALL to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check (((user_id = ( SELECT auth.uid() AS uid)) AND (NOT ( SELECT est_suspendu() AS est_suspendu))));
create policy "annonce en cours" on public.annonces as PERMISSIVE for SELECT to anon, authenticated using ((actif AND (debut <= now()) AND ((fin IS NULL) OR (fin > now()))));
create policy "documents publies" on public.documents_legaux as PERMISSIVE for SELECT to anon, authenticated using (true);
create policy "noter mes demandes" on public.avis_demandes as PERMISSIVE for INSERT to authenticated with check (((user_id = ( SELECT auth.uid() AS uid)) AND (NOT est_suspendu())));
create policy "lecture connectes" on public.actions_analyse as PERMISSIVE for SELECT to authenticated using (true);
create policy "lecture connectes" on public.opcvm_analyse as PERMISSIVE for SELECT to authenticated using (true);
create policy "lecture connectes" on public.seances as PERMISSIVE for SELECT to authenticated using (true);
create policy "lecture connectes" on public.obligations_analyse as PERMISSIVE for SELECT to authenticated using (true);
create policy "lecture connectes" on public.indices as PERMISSIVE for SELECT to authenticated using (true);
create policy "budget_lectures : lecture des siennes" on public.budget_lectures as PERMISSIVE for SELECT to authenticated using ((user_id = auth.uid()));
create policy "lecture connectes" on public.cibles_profil as PERMISSIVE for SELECT to authenticated using (true);
create policy "mes operations" on public.operations as PERMISSIVE for ALL to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check (((user_id = ( SELECT auth.uid() AS uid)) AND (NOT ( SELECT est_suspendu() AS est_suspendu))));
create policy "mes propositions" on public.propositions as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "bafibot : ajouter mes messages" on public.bafibot_messages as PERMISSIVE for INSERT to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "bafibot : effacer mes messages" on public.bafibot_messages as PERMISSIVE for DELETE to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "bafibot : lire mes messages" on public.bafibot_messages as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy evenements_lecture on public.evenements_titres as PERMISSIVE for SELECT to authenticated using (true);
create policy "bafibot : mon état" on public.bafibot_etat as PERMISSIVE for ALL to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "lecture sgi" on public.sgi as PERMISSIVE for SELECT to authenticated using (true);
create policy "lecture gestionnaires" on public.gestionnaires_acces as PERMISSIVE for SELECT to authenticated using (true);
create policy "mes evenements de prise en main" on public.tutoriel_evenements as PERMISSIVE for INSERT to authenticated with check (((user_id = ( SELECT auth.uid() AS uid)) AND (NOT ( SELECT est_suspendu() AS est_suspendu))));
create policy "mon profil lecture" on public.profils as PERMISSIVE for SELECT to authenticated using ((id = ( SELECT auth.uid() AS uid)));
create policy "mon profil modification" on public.profils as PERMISSIVE for UPDATE to authenticated using (((id = ( SELECT auth.uid() AS uid)) AND (NOT suspendu))) with check (((id = ( SELECT auth.uid() AS uid)) AND (NOT suspendu)));
create policy "mon avis" on public.avis as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "notations : lecture console" on public.notations_agences as PERMISSIVE for SELECT to authenticated using (has_permission('qualite.read'::text));
create policy "mes appareils" on public.push_abonnements as PERMISSIVE for ALL to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "mes rappels" on public.rappels as PERMISSIVE for ALL to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "budget projets : la personne seule" on public.budget_projets as PERMISSIVE for ALL to authenticated using ((user_id = auth.uid())) with check ((user_id = auth.uid()));
create policy "ma regularite" on public.epargne_publique as PERMISSIVE for ALL to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check (((user_id = ( SELECT auth.uid() AS uid)) AND (NOT est_suspendu())));
create policy demander on public.abonnement_demandes as PERMISSIVE for INSERT to authenticated with check (((user_id = ( SELECT auth.uid() AS uid)) AND (statut = 'en_attente'::text) AND (NOT est_suspendu())));
create policy "mes demandes" on public.abonnement_demandes as PERMISSIVE for SELECT to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));

-- ===== copie_prod_08_droits_stockage_cron =====
do $$
declare
  acls jsonb := '{"tarifs":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres,anon=r/postgres,authenticated=r/postgres}","quotas_formules":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres,anon=r/postgres,authenticated=r/postgres}","fractionnements":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres,anon=r/postgres,authenticated=r/postgres}","cercle_demandes":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","cercle_signalements":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","resumes_notations":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","propositions_ia":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","budget_profils":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","budget_mouvements":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","corrections_marche":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","parametres_moteur":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","traitements":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","coffre_plans":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","coffre_mouvements":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","user_roles":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","annonces":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres,anon=r/postgres,authenticated=r/postgres}","documents_legaux":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres,anon=r/postgres,authenticated=r/postgres}","avis_demandes":"{postgres=arwdDxtm/postgres,authenticated=arDxtm/postgres,service_role=arwdDxtm/postgres}","actions_analyse":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","opcvm_analyse":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","seances":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","obligations_analyse":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","messages_contact":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","indices":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","budget_lectures":"{postgres=arwdDxtm/postgres,anon=rDxtm/postgres,authenticated=rDxtm/postgres,service_role=arwdDxtm/postgres}","cibles_profil":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","operations":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","propositions":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","anomalies_donnees":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","corrections_financieres":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","corrections_dividendes":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","etats_financiers":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","roles":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","permissions":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","role_permissions":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","rescan_demandes":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","bafibot_messages":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","audit_log":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","evenements_titres":"{postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","bafibot_etat":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","sgi":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres,authenticated=r/postgres}","gestionnaires_acces":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres,authenticated=r/postgres}","tutoriel_evenements":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","profils":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","avis":"{postgres=arwdDxtm/postgres,authenticated=rDxtm/postgres,service_role=arwdDxtm/postgres}","notations_agences":"{postgres=arwdDxtm/postgres,anon=rDxtm/postgres,authenticated=rDxtm/postgres,service_role=arwdDxtm/postgres}","push_abonnements":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","chiffres_communaute":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","rappels":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","budget_projets":"{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","cercles":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","cercle_membres":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","epargne_publique":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres,authenticated=arwd/postgres}","cercle_encouragements":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","abonnement_demandes":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres,authenticated=ar/postgres}","v_alertes_positions":"{postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","abonnements":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","usage_mensuel":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","credits":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","parrainages":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}","codes_parrain":"{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}"}';
  sans_anon text[] := array['rejoindre_cercle','ma_formule','consommer','admin_abonnements','_quotas','admin_traiter_demande','admin_modifier_quotas','admin_modifier_tarif','admin_abonnement','admin_definir_formule','admin_crediter','admin_prise_en_main','_exiger','admin_masquer_cercle','creer_profil','_email_visible','seuil_investissement','admin_fractionnements','admin_qualite_resume','admin_anomalies','admin_traiter_anomalie','admin_etats','admin_corriger_postes','admin_rescanner','admin_corriger_dividende','admin_declarer_fractionnement','admin_detecter_fractionnements','admin_corrections_historique','synchroniser_anomalies','publier_etats_financiers','rendre_rescan','_detecter_fractionnements','_arrondi_vitrine','_calculer_chiffres_communaute','_journaliser','admin_annuler_relecture','admin_rescanner_lot','admin_rescanner_source','admin_audit','admin_rejeter_ia','admin_resumes_notations','admin_budget_usage','_moi_email','encourager_cercle','_jeton_relance','admin_relectures','admin_attribuer_role','admin_lire_ia','admin_propositions_ia','admin_valider_ia','publier_proposition_ia','admin_valider_resume','admin_rejeter_resume','admin_refaire_resume','publier_resume_notation','mes_cercles','admin_traitements','admin_publier_document','admin_tableau_de_bord','admin_utilisateurs','admin_portefeuille','admin_suspendre','epargne_mouvement','mon_epargne','epargne_envoyer_sgi','_epargne_solde','epargne_resumes','purger_propositions','_parametres_definis','admin_moi','admin_supprimer','admin_exporter','admin_habilitations','admin_parametres','admin_retirer_role','admin_donnees','admin_corriger','admin_modifier_parametre','admin_relancer','admin_annonces','admin_publier_annonce','admin_retirer_annonce','admin_documents','suivre_identifiants','admin_univers','admin_modifier_gestionnaire','admin_sgi','nettoyer_numeros_en_attente','admin_abonnes','definir_parrain','_limite_cercles','apercu_cercle','admin_formules','admin_moderer_avis','_pseudo_moi','donner_avis','_capacite_cercle','admin_avis','formule_effective','_pseudo','quitter_cercle','_prix_demande','admin_tarifs','creer_cercle','admin_cercles_publics','publier_cercle','_limite_appartenance','_demandes_max','cercles_publics','demander_adhesion','annuler_demande','mes_demandes','demandes_recues','repondre_demande','signaler_cercle'];
  sans_auth text[] := array['_exiger','creer_profil','_email_visible','synchroniser_anomalies','publier_etats_financiers','rendre_rescan','_detecter_fractionnements','_arrondi_vitrine','_calculer_chiffres_communaute','_journaliser','_moi_email','_jeton_relance','publier_proposition_ia','publier_resume_notation','epargne_resumes','purger_propositions','_parametres_definis','suivre_identifiants','nettoyer_numeros_en_attente'];
  t text; r record; f record;
begin
  for t in select jsonb_object_keys(acls) loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    for r in select a.grantee::regrole::text g, a.privilege_type p from aclexplode((acls->>t)::aclitem[]) a
             where a.grantee::regrole::text in ('anon','authenticated') loop
      execute format('grant %s on public.%I to %I', r.p, t, r.g);
    end loop;
  end loop;
  for f in select p.oid::regprocedure s, p.proname n from pg_proc p where p.pronamespace = 'public'::regnamespace loop
    if f.n = any(sans_anon) then execute format('revoke execute on function %s from public, anon', f.s); end if;
    if f.n = any(sans_auth) then execute format('revoke execute on function %s from public, authenticated', f.s); end if;
  end loop;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
 ('documents-analyste', 'documents-analyste', false, 20971520, array['application/pdf']),
 ('audios', 'audios', true, 2097152, array['audio/mpeg','audio/mp3','audio/mp4','audio/x-m4a','audio/aac','audio/ogg','audio/webm','audio/opus'])
on conflict (id) do nothing;

create policy "audios : dépôt admin" on storage.objects as PERMISSIVE for INSERT to authenticated with check (((bucket_id = 'audios'::text) AND public.has_permission('comms.manage'::text) AND public.mfa_ok() AND (name ~ '^(fr|wo)/[a-z0-9-]{1,40}$'::text)));
create policy "audios : lecture publique" on storage.objects as PERMISSIVE for SELECT to anon, authenticated using ((bucket_id = 'audios'::text));
create policy "audios : remplacement admin" on storage.objects as PERMISSIVE for UPDATE to authenticated using (((bucket_id = 'audios'::text) AND public.has_permission('comms.manage'::text) AND public.mfa_ok())) with check (((bucket_id = 'audios'::text) AND public.has_permission('comms.manage'::text) AND public.mfa_ok() AND (name ~ '^(fr|wo)/[a-z0-9-]{1,40}$'::text)));
create policy "audios : retrait admin" on storage.objects as PERMISSIVE for DELETE to authenticated using (((bucket_id = 'audios'::text) AND public.has_permission('comms.manage'::text) AND public.mfa_ok()));
create policy "documents analyste : depot" on storage.objects as PERMISSIVE for INSERT to authenticated with check (((bucket_id = 'documents-analyste'::text) AND public.has_permission('qualite.corriger'::text)));
create policy "documents analyste : lecture" on storage.objects as PERMISSIVE for SELECT to authenticated using (((bucket_id = 'documents-analyste'::text) AND public.has_permission('qualite.read'::text)));

select cron.schedule('bafi-numeros-en-attente', '*/10 * * * *', 'select public.nettoyer_numeros_en_attente()');

-- ===== copie_prod_09_droits_fonctions =====
do $$
declare
  sans_anon text[] := array['rejoindre_cercle','ma_formule','consommer','admin_abonnements','_quotas','admin_traiter_demande','admin_modifier_quotas','admin_modifier_tarif','admin_abonnement','admin_definir_formule','admin_crediter','admin_prise_en_main','_exiger','admin_masquer_cercle','creer_profil','_email_visible','seuil_investissement','admin_fractionnements','admin_qualite_resume','admin_anomalies','admin_traiter_anomalie','admin_etats','admin_corriger_postes','admin_rescanner','admin_corriger_dividende','admin_declarer_fractionnement','admin_detecter_fractionnements','admin_corrections_historique','synchroniser_anomalies','publier_etats_financiers','rendre_rescan','_detecter_fractionnements','_arrondi_vitrine','_calculer_chiffres_communaute','_journaliser','admin_annuler_relecture','admin_rescanner_lot','admin_rescanner_source','admin_audit','admin_rejeter_ia','admin_resumes_notations','admin_budget_usage','_moi_email','encourager_cercle','_jeton_relance','admin_relectures','admin_attribuer_role','admin_lire_ia','admin_propositions_ia','admin_valider_ia','publier_proposition_ia','admin_valider_resume','admin_rejeter_resume','admin_refaire_resume','publier_resume_notation','mes_cercles','admin_traitements','admin_publier_document','admin_tableau_de_bord','admin_utilisateurs','admin_portefeuille','admin_suspendre','epargne_mouvement','mon_epargne','epargne_envoyer_sgi','_epargne_solde','epargne_resumes','purger_propositions','_parametres_definis','admin_moi','admin_supprimer','admin_exporter','admin_habilitations','admin_parametres','admin_retirer_role','admin_donnees','admin_corriger','admin_modifier_parametre','admin_relancer','admin_annonces','admin_publier_annonce','admin_retirer_annonce','admin_documents','suivre_identifiants','admin_univers','admin_modifier_gestionnaire','admin_sgi','nettoyer_numeros_en_attente','admin_abonnes','definir_parrain','_limite_cercles','apercu_cercle','admin_formules','admin_moderer_avis','_pseudo_moi','donner_avis','_capacite_cercle','admin_avis','formule_effective','_pseudo','quitter_cercle','_prix_demande','admin_tarifs','creer_cercle','admin_cercles_publics','publier_cercle','_limite_appartenance','_demandes_max','cercles_publics','demander_adhesion','annuler_demande','mes_demandes','demandes_recues','repondre_demande','signaler_cercle'];
  sans_auth text[] := array['_exiger','creer_profil','_email_visible','synchroniser_anomalies','publier_etats_financiers','rendre_rescan','_detecter_fractionnements','_arrondi_vitrine','_calculer_chiffres_communaute','_journaliser','_moi_email','_jeton_relance','publier_proposition_ia','publier_resume_notation','epargne_resumes','purger_propositions','_parametres_definis','suivre_identifiants','nettoyer_numeros_en_attente'];
  f record;
begin
  for f in select p.oid::regprocedure s, p.proname n from pg_proc p where p.pronamespace = 'public'::regnamespace loop
    execute format('revoke execute on function %s from public', f.s);
    execute format('grant execute on function %s to service_role', f.s);
    if not (f.n = any(sans_anon)) then execute format('grant execute on function %s to anon', f.s); end if;
    if not (f.n = any(sans_auth)) then execute format('grant execute on function %s to authenticated', f.s); end if;
  end loop;
end $$;
