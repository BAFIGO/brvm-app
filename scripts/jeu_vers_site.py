#!/usr/bin/env python3
"""Bim Bim Crash -> site Bafi Finance (dossier site/jeu/).

Le jeu est livré en un seul fichier (dist/index.html du dépôt bim-crash) avec ses scripts
écrits dans la page. Le site interdit les scripts écrits dans la page (règle de sécurité CSP
« script-src 'self' » de site/jeu/.htaccess) : ce script sort donc chaque bloc <script> dans
son propre fichier jeu-N.js (dans l'ordre : jeu-1.js, jeu-2.js, ...) et le remplace dans la
page par <script src="jeu-N.js?v=VERSION"></script>. La version est lue dans la balise
<meta name="bim-crash-version">. Il met aussi à jour la version de l'iframe du jeu dans
site/app/jeu-pont.js (« ../jeu/?v=VERSION »).

Usage :
    python3 scripts/jeu_vers_site.py CHEMIN/VERS/bim-crash/dist/index.html [--verifier]

--verifier : ne modifie rien, signale seulement si les fichiers du site diffèrent.
"""
import pathlib
import re
import sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
DOSSIER_JEU = RACINE / "site" / "jeu"
PONT = RACINE / "site" / "app" / "jeu-pont.js"

SCRIPT = re.compile(r"<script>(.*?)</script>", re.S)
VERSION = re.compile(r'<meta name="bim-crash-version" content="(\d+\.\d+\.\d+)">')
POLICES = re.compile(r'<link [^>]*https://fonts\.(?:googleapis|gstatic)\.com[^>]*>\n')
IFRAME = re.compile(r'"\.\./jeu/\?v=\d+\.\d+\.\d+"')


def convertir(source: str):
    m = VERSION.search(source)
    if not m:
        sys.exit("Version introuvable (<meta name=\"bim-crash-version\">).")
    version = m.group(1)
    if re.search(r"<script\s[^>]*>", source):
        sys.exit("Balise <script> avec attributs inattendue : à traiter à la main.")
    if re.search(r"\son[a-z]+\s*=", re.sub(r"<script>.*?</script>", "", source, flags=re.S)):
        sys.exit("Gestionnaire d'événement écrit dans le HTML (onclick=...) : bloqué par la CSP.")
    fichiers = {}

    def remplacer(m):
        n = len(fichiers) + 1
        nom = f"jeu-{n}.js"
        fichiers[nom] = m.group(1)
        return f'<script src="{nom}?v={version}"></script>'

    # Polices Google retirées : bloquées par la CSP (style-src 'self') et elles enverraient
    # l'adresse des joueurs à un tiers. Le jeu retombe sur les polices du système.
    source = POLICES.sub("", source)
    page = SCRIPT.sub(remplacer, source)
    fichiers["index.html"] = page
    return version, fichiers


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    verifier = "--verifier" in sys.argv
    if len(args) != 1:
        sys.exit(__doc__)
    source = pathlib.Path(args[0]).read_text(encoding="utf-8")
    version, fichiers = convertir(source)

    pont = PONT.read_text(encoding="utf-8")
    if len(IFRAME.findall(pont)) != 1:
        sys.exit("Adresse de l'iframe introuvable dans jeu-pont.js.")
    fichiers_pont = IFRAME.sub(f'"../jeu/?v={version}"', pont)

    cibles = {DOSSIER_JEU / nom: texte for nom, texte in fichiers.items()}
    cibles[PONT] = fichiers_pont
    anciens = sorted(p for p in DOSSIER_JEU.glob("jeu-*.js") if p not in cibles)

    differents = [p for p, t in cibles.items() if not p.exists() or p.read_text(encoding="utf-8") != t]
    if verifier:
        for p in differents + anciens:
            print("différent :", p.relative_to(RACINE))
        sys.exit(1 if differents or anciens else 0)

    for p, t in cibles.items():
        p.write_text(t, encoding="utf-8", newline="")
    for p in anciens:
        p.unlink()
    print(f"Bim Bim Crash {version} : {len(fichiers) - 1} scripts -> site/jeu/, iframe ?v={version}")
    for p in differents:
        print("  modifié :", p.relative_to(RACINE))
    for p in anciens:
        print("  supprimé :", p.relative_to(RACINE))


if __name__ == "__main__":
    main()
