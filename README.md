# Fiches de scores multi-jeux

Site statique (HTML/CSS/JS, sans dépendance) pour tenir les scores de plusieurs jeux de société. L'accueil propose une tuile par jeu ; le bouton en haut à gauche de chaque fiche permet de revenir à ce choix.

| Jeu | Dossier | Particularités |
|---|---|---|
| Happy Double | `happy-double/` | Une feuille par joueur, sur le fond de la feuille officielle |
| Sur les traces de Darwin | `darwin/` | Une feuille commune, tous les joueurs visibles côte à côte, cumul de valeurs dans une case |

## Utilisation

- **Local** : ouvrir `index.html` dans un navigateur. Tout fonctionne, sauf l'installation en application (PWA).
- **PWA** : déposer le dossier sur n'importe quel hébergement statique HTTPS (GitHub Pages, Netlify Drop, Cloudflare Pages…). Le navigateur propose alors « Installer » (aussi sur l'accueil et dans le menu ☰ des fiches) et l'application fonctionne hors ligne.

Hébergement actuel : https://ghomerr.github.io/happy-double-score/ — déployé automatiquement à chaque push sur `main` par [.github/workflows/pages.yml](.github/workflows/pages.yml).

Pour tester la PWA en local : `python -m http.server 8000` puis http://localhost:8000.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html`, `home.css`, `home.js` | Accueil : choix du jeu |
| `common/` | Socle partagé : styles, icônes, messages, partage, installation |
| `happy-double/`, `darwin/` | Une fiche par jeu : `index.html`, `app.css`, `app.js`, `assets/`, `icons/` |
| `happy-double/assets/sheet.svg` | Fond vectoriel extrait de `GIGAMIC_HAPPY-DOUBLE_BLOC-SCORE_WEB.pdf` |
| `darwin/assets/` | Carte et pion Darwin extraits du [livret de règles](https://medias.sorryweare.fr/wp-content/uploads/2023/01/Rules_Darwin_FR.pdf), pictogrammes redessinés |
| `*/assets/qr.svg` | QR code de la page (à régénérer si l'adresse du site change, avec `BASE_URL` dans `common/common.js`) |
| `manifest.webmanifest`, `sw.js`, `icons/` | PWA (installation et hors ligne) |

Après une modification des fichiers, incrémenter `VERSION` dans `sw.js` pour que les appareils installés récupèrent la mise à jour.

### Ajouter un jeu

1. Créer son dossier avec `index.html`, `app.css`, `app.js`, qui chargent `../common/common.css` et `../common/common.js`.
2. Ajouter une tuile dans `index.html`.
3. Ajouter ses fichiers à `ASSETS` dans `sw.js` et son dossier à la copie dans `.github/workflows/pages.yml`.

## Happy Double : points d'une manche

Somme des cases (points de double compris) + bonus de la zone de risque selon la dernière case remplie (L3 +5, L4 +10, L5 +15, L6 +20).
- Ligne nulle : 0, ou ce qui précède la parenthèse si le filet de sécurité a été posé (bonus de la zone atteinte avant la parenthèse inclus).
- Quitte ou double : total de la ligne × 2, sauf en cas d'élimination.

## Sur les traces de Darwin : calcul du total

Découvertes + Cartographie (boussoles × cartes visibles) + Publications (5 PV chacune) + Théories + pion Darwin (2 PV, un seul détenteur). En cas d'égalité, les points de Théories départagent.
