-- Correctif B1 / B2 (18/12/2026) : « Mes dividendes » affichait « Le calendrier des dividendes n'est pas encore disponible »
-- même en formule Investisseur, et « Fixer mon propre plancher » échouait.
-- Cause : les règles RLS de dividendes_titres et planchers_perso appellent public.formule_effective(auth.uid()), fonction
-- interne dont l'exécution est retirée au rôle authenticated (fonctions internes verrouillées) : la lecture échoue pour tous.
-- Correction : public.ma_formule_courante() (SECURITY DEFINER, sans paramètre) ne renvoie que la formule de la personne
-- connectée ; formule_effective reste fermée (elle donnerait la formule de n'importe quel compte). Les règles sont réécrites
-- avec cette fonction ; celles de planchers_perso seulement si la table existe (B2 pas encore en production).
-- Idempotent. Retour arrière : supabase/rollback/20261218160000_b1_b2_regles_formule_courante.sql

create or replace function public.ma_formule_courante()
 returns text
 language sql
 stable security definer
 set search_path to ''
as $function$
  select public.formule_effective(auth.uid());
$function$;
revoke all on function public.ma_formule_courante() from public, anon;
grant execute on function public.ma_formule_courante() to authenticated, service_role;

drop policy if exists dividendes_titres_investisseur on public.dividendes_titres;
create policy dividendes_titres_investisseur on public.dividendes_titres as permissive for select to authenticated
  using ((select public.ma_formule_courante()) = 'investisseur');

do $b2$
begin
  if to_regclass('public.planchers_perso') is null then return; end if;   -- B2 pas encore installé : rien à faire
  execute 'drop policy if exists planchers_perso_ajouter on public.planchers_perso';
  execute $p$create policy planchers_perso_ajouter on public.planchers_perso for insert to authenticated
    with check (user_id = (select auth.uid()) and (select public.ma_formule_courante()) = 'investisseur')$p$;
  execute 'drop policy if exists planchers_perso_modifier on public.planchers_perso';
  execute $p$create policy planchers_perso_modifier on public.planchers_perso for update to authenticated
    using (user_id = (select auth.uid()))
    with check (user_id = (select auth.uid()) and (select public.ma_formule_courante()) = 'investisseur')$p$;
end $b2$;
