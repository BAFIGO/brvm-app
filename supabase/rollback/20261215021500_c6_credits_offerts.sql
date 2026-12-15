-- Retour arrière de 20261215021500_c6_credits_offerts.sql : rétablit admin_crediter et ma_formule
-- telles que livrées dans 20261202230000_structure_initiale.sql. Idempotent ; aucune donnée modifiée.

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
