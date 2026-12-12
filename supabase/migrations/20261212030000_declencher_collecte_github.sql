-- Déclenchement fiable des collectes GitHub (brvm-portefeuille) depuis la base, à la place de l'horloge de GitHub
-- (ses tâches programmées partent avec des heures de retard, ou pas du tout).
-- Le jeton GitHub est rangé dans le coffre (Vault) sous le nom « github_jeton_actions » : jeton à droits fins,
-- limité au dépôt brvm-portefeuille, droit « Actions : lecture et écriture » seulement. Jamais dans le code.
create schema if not exists prive;
revoke all on schema prive from public, anon, authenticated;

create or replace function prive.lancer_workflow(fichier text, branche text default 'main')
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  jeton text;
begin
  select decrypted_secret into jeton from vault.decrypted_secrets where name = 'github_jeton_actions';
  if jeton is null or jeton = '' then
    raise exception 'Jeton GitHub absent du coffre (github_jeton_actions)';
  end if;
  return net.http_post(
    url := 'https://api.github.com/repos/BAFIGO/brvm-portefeuille/actions/workflows/' || fichier || '/dispatches',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || jeton,
      'Accept', 'application/vnd.github+json',
      'X-GitHub-Api-Version', '2022-11-28',
      'User-Agent', 'bafi-finance-cron',
      'Content-Type', 'application/json'),
    body := jsonb_build_object('ref', branche)
  );
end;
$$;

revoke all on function prive.lancer_workflow(text, text) from public, anon, authenticated;
