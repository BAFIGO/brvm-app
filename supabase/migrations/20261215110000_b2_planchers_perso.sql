-- B2 – Planchers : l'automatique est la règle, le plancher fixé par l'utilisateur l'exception (validé le 15/12/2026).
-- 1. Table planchers_perso : un plancher personnel par titre et par personne ; chacun ne voit et ne modifie que les siens
--    (RLS) ; création ou modification réservée à la formule Investisseur (contrôle serveur, proposition en attente de
--    confirmation d'Ibrahim). Supprimer la ligne = revenir au plancher automatique.
-- 2. Vue v_alertes_positions : pour les actions, le plancher personnel remplace le plancher automatique (plancher
--    suiveur) quand il existe ; nouvelle colonne plancher_source ('auto' / 'perso', NULL hors actions), ajoutée en fin.
--    La vue est réécrite à partir de sa définition en base (pg_get_viewdef) avec des remplacements vérifiés un à un :
--    si la définition attendue n'est pas trouvée, la migration s'arrête sans rien modifier.
-- Idempotent. Retour arrière : supabase/rollback/20261215110000_b2_planchers_perso.sql

create table if not exists public.planchers_perso (
  user_id uuid default auth.uid() not null references auth.users(id) on delete cascade,
  ticker text not null,
  plancher numeric not null,
  modifie_le timestamp with time zone default now() not null,
  constraint planchers_perso_pkey primary key (user_id, ticker),
  constraint planchers_perso_plancher_check check (plancher > 0 and plancher < 100000000)
);
alter table public.planchers_perso enable row level security;
revoke all on table public.planchers_perso from public, anon, authenticated;
grant select, insert, update, delete on table public.planchers_perso to authenticated;
grant all on table public.planchers_perso to service_role;

drop policy if exists planchers_perso_lire on public.planchers_perso;
create policy planchers_perso_lire on public.planchers_perso for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists planchers_perso_ajouter on public.planchers_perso;
create policy planchers_perso_ajouter on public.planchers_perso for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.formule_effective(auth.uid())) = 'investisseur');
drop policy if exists planchers_perso_modifier on public.planchers_perso;
create policy planchers_perso_modifier on public.planchers_perso for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (select public.formule_effective(auth.uid())) = 'investisseur');
drop policy if exists planchers_perso_supprimer on public.planchers_perso;
create policy planchers_perso_supprimer on public.planchers_perso for delete to authenticated using (user_id = (select auth.uid()));

do $migration$
declare d text; r record;
begin
  d := pg_get_viewdef('public.v_alertes_positions'::regclass, true);
  if position('plancher_source' in d) > 0 then return; end if;            -- déjà appliquée
  for r in select * from (values
    (1, E'             CROSS JOIN LATERAL ( SELECT GREATEST(\n',
        E'             LEFT JOIN public.planchers_perso pp ON pp.user_id = p.user_id AND pp.ticker = p.ticker\n             CROSS JOIN LATERAL ( SELECT COALESCE(pp.plancher, GREATEST(\n'),
    (2, E'COALESCE(h.plus_haut, 0::numeric) * 0.85) AS plancher) s',
        E'COALESCE(h.plus_haut, 0::numeric) * 0.85)) AS plancher, pp.plancher IS NOT NULL AS perso) s'),
    (3, E'                END AS motif\n           FROM pos p\n',
        E'                END AS motif,\n                CASE WHEN s.perso THEN ''perso''::text ELSE ''auto''::text END AS plancher_source\n           FROM pos p\n'),
    (4, E'    act.motif\n   FROM act\n', E'    act.motif,\n    act.plancher_source\n   FROM act\n'),
    (5, E'    obl.case_1 AS motif\n   FROM obl ', E'    obl.case_1 AS motif,\n    NULL::text AS plancher_source\n   FROM obl '),
    (6, E'    opc.case_1 AS motif\n   FROM opc ', E'    opc.case_1 AS motif,\n    NULL::text AS plancher_source\n   FROM opc '),
    (7, E'    inc."?column?_1" AS motif\n   FROM inc ', E'    inc."?column?_1" AS motif,\n    NULL::text AS plancher_source\n   FROM inc ')
  ) as t(n, avant, apres) order by n loop
    if (length(d) - length(replace(d, r.avant, ''))) / length(r.avant) <> 1 then
      raise exception 'B2 : définition de v_alertes_positions inattendue (remplacement %), rien n''est modifié', r.n;
    end if;
    d := replace(d, r.avant, r.apres);
  end loop;
  execute 'create or replace view public.v_alertes_positions with (security_invoker=true) as ' || d;
end $migration$;
