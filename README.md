# MiamBox

MiamBox est le livre de recettes de la famille. Chacun a le sien. On le feuillette comme un classeur : une couverture, des intercalaires, puis la fiche. Une recette peut rester privée ou être partagée. L'application s'installe sur le téléphone, se lit hors ligne, et parle français.

Le site public est [miam-box.vercel.app](https://miam-box.vercel.app).

## Le livre

- **Couverture.** L'accueil salue par le prénom (« Bonjour Camille »). Ouvrir entre dans le livre.
- **Le Livre.** Intercalaires des grandes sections (Entrées, Plats, Pâtisserie…), puis les sous-sections. La recherche et les filtres (étiquette, favori, tout le livre) vivent ici.
- **Sections.** On crée, renomme, supprime, replie et réordonne les intercalaires. Les parents se déplacent entre eux, les sous-sections dans leur parent. L'ordre est celui des onglets, des menus et de la liste du formulaire.
- **Fiche recette.** Présentation proche d'un grand site de cuisine : photo, temps, portions, difficulté, coût, ingrédients en liste ou en grille, étapes numérotées, étiquettes de régime et d'allergènes, notes et étoiles personnelles. Les listes montrent une vignette, ou une icône si la photo manque.
- **PDF.** Imprimer produit une page A4 : logo, titre, photo, méta, ingrédients, étapes, notes, étiquettes, numéros de page. Sur ordinateur, la liste de courses ouvre le dialogue d'impression. Sur iPhone (application installée ou écran tactile), le PDF part dans la feuille de partage.

## Importer

Rien n'est enregistré avant une relecture.

- **Adresse.** La page est lue par le serveur. S'il y a un JSON-LD `schema.org/Recipe` (comme sur Marmiton), il est utilisé tel quel. Sinon l'assistant en tire une recette.
- **Texte collé.** On peut joindre une photo (`image/*`, y compris HEIC). Elle est réduite comme sur la fiche, puis enregistrée dans `users/{uid}/photos/{id}.jpg`. Une image collée depuis le presse-papiers est acceptée. Après l'enregistrement, **Importer une autre recette** vide le formulaire pour enchaîner.
- **Fichier.** `.txt` ou PDF. Le PDF est lu sur l'appareil : seul le texte part vers l'assistant.
- **Raccourci iPhone.** Depuis Notes, Partager, **Envoyer à MiamBox**. Le mode d'emploi est dans Compte et dans [docs/raccourci-iphone.md](docs/raccourci-iphone.md). Le jeton ne s'affiche qu'une fois. Seule son empreinte est gardée.

## Au quotidien

- **Assistant Grok.** Il structure un texte, une page sans données schema.org, ou une idée à partir du frigo. Il propose aussi le type de repas (petit-déjeuner, déjeuner, goûter, dîner).
- **Menu.** Entrée, plat, dessert, nombre de convives, temps total.
- **Frigo.** On liste ce qu'il reste. L'assistant propose une recette à relire.
- **Semaine.** Petit-déjeuner, déjeuner, goûter, dîner. Les suggestions suivent le type de repas (pas de viande au petit-déjeuner, les douceurs au goûter). **Afficher toutes les recettes** enlève le filtre. La semaine peut remplir la liste de courses.
- **Courses.** Quantités à l'échelle, mêmes ingrédients fusionnés. **Déjà à la maison** sort l'article de la liste et le garde dans un bloc replié. **Vider la liste** retire ce qu'il reste à acheter, après confirmation. Les articles déjà à la maison restent.
- **Famille.** Création, invitation par l'adresse exacte du compte, recettes partagées lisibles et modifiables par les membres. La photo reste dans l'espace de l'auteur : le livre partagé en garde le lien. L'e-mail d'invitation n'est pas envoyé : la personne la voit en se connectant.
- **Compte.** Nom affiché, photo de profil (512 px, sinon la photo Google, sinon les initiales), jeton du raccourci, export JSON, diagnostic (domaine, e-mail, Storage, lecture et écriture du profil).

## Connexion et apparence

E-mail et mot de passe (adresse à confirmer), Google, Apple. Thème clair, sombre, ou celui du système. Installable : sur iPhone, Partager puis Sur l'écran d'accueil ; sur Android, Installer l'application. Au déploiement suivant, une modale propose **Mettre à jour** ou **Plus tard**.

## Technique

React, TypeScript, Vite, Tailwind. Firebase Authentication, Firestore (base `(default)`, région `europe-west9`) et Storage (`miambox-ae4c4.firebasestorage.app`). Les fonctions serveur sont dans `/api` sur Vercel. L'assistant est Grok, via l'API xAI compatible OpenAI (`https://api.x.ai/v1/chat/completions`).

### En local

Node.js 22 ou plus récent.

```bash
npm install
cp .env.example .env.local
npm run dev
```

L'application est sur `http://localhost:5173`. Sans Firebase, l'écran d'accueil liste les variables manquantes.

```bash
npm run check      # lint, types, tests, absence d'emoji, chargement ESM des fonctions /api
npm run check:api  # compile /api et importe chaque entrée, dont shortcut-import
npm run build
npm run preview
```

Émulateurs (Java requis) :

```bash
npx firebase-tools emulators:start --project demo-miambox
```

Dans `.env.local`, `VITE_FIREBASE_EMULATORS=1` et le même `VITE_FIREBASE_PROJECT_ID`. Les autres clés web peuvent être factices.

### Variables

Noms seulement. Les valeurs restent dans `.env.local` ou dans Vercel, jamais dans le dépôt. Un import `.env` peut garder des guillemets et des `\n` littéraux : le serveur les nettoie.

| Nom | Rôle |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | Clé web |
| `VITE_FIREBASE_AUTH_DOMAIN` | Domaine Auth |
| `VITE_FIREBASE_PROJECT_ID` | Projet |
| `VITE_FIREBASE_STORAGE_BUCKET` | Bucket des photos |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Sender ID |
| `VITE_FIREBASE_APP_ID` | App ID |
| `VITE_FIREBASE_EMULATORS` | `1` en local, vide en production |
| `FIREBASE_ADMIN_PROJECT_ID` | Admin, serveur |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | Admin, serveur |
| `FIREBASE_ADMIN_PRIVATE_KEY` | Admin, serveur |
| `XAI_API_KEY` | Assistant |
| `XAI_MODEL` | Modèle, défaut `grok-4.20-non-reasoning` |

`GET /api/health` dit quelles variables sont présentes, sans jamais les renvoyer.

### Déployer

Pousser sur `main` déclenche Vercel (site et `/api`). Les règles Firebase se déploient à part :

```bash
npx firebase-tools login
npx firebase-tools use miambox-ae4c4
npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage
```

Firestore est en `europe-west9`. Storage se crée avec Get Started avant le premier déploiement de `storage.rules`. Le domaine `miam-box.vercel.app` doit figurer dans Authentication, Settings, Authorized domains.

Les fonctions sont `extract`, `suggest`, `import-url`, `health` et `shortcut-import`. Ce ne sont pas des routes React.
