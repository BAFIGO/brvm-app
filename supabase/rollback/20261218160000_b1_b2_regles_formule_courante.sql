-- Retour arrière de 20261218160000_b1_b2_regles_formule_courante.sql : règles d'origine de B1 / B2, fonction retirée.
drop policy if exists dividendes_titres_investisseur on public.dividendes_titres;
create policy dividendes_titres_investisseur on public.dividendes_titres as permissive for select to authenticated
  using ((select public.formule_effective(auth.uid())) = 'investisseur');

do $b2$
begin
  if to_regclass('public.planchers_perso') is null then return; end if;
  execute 'drop policy if exists planchers_perso_ajouter on public.planchers_perso';
  execute $p$create policy planchers_perso_ajouter on public.planchers_perso for insert to authenticated
    with check (user_id = (select auth.uid()) and (select public.formule_effective(auth.uid())) = 'investisseur')$p$;
  execute 'drop policy if exists planchers_perso_modifier on public.planchers_perso';
  execute $p$create policy planchers_perso_modifier on public.planchers_perso for update to authenticated
    using (user_id = (select auth.uid()))
    with check (user_id = (select auth.uid()) and (select public.formule_effective(auth.uid())) = 'investisseur')$p$;
end $b2$;

drop function if exists public.ma_formule_courante();
