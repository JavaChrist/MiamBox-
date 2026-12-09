# MiamBox

Livre de recettes familial. Chaque personne a son livre. Une recette peut être partagée avec la famille : elle devient alors visible et modifiable par les membres. L'application est une PWA (installable, recettes consultables hors ligne), en français, avec un thème clair, un thème sombre, ou le réglage du système.

Le socle reprend les habitudes de [GéoFR](https://github.com/JavaChrist/geo-europe) : React, Firebase, modales dans les couleurs de l'application (jamais `window.alert`), et une proposition de mise à jour quand une nouvelle version est prête. Ici le bundler est Vite, et le service worker vient de `vite-plugin-pwa`.

## Fonctions

- Compte : e-mail et mot de passe (avec confirmation de l'adresse et réinitialisation), Google, Apple.
- Le livre s'ouvre comme un classeur : couverture, intercalaires (sections et sous-sections), sommaire, puis la page recette. Les sections se créent, se renomment et se suppriment dans l'application.
- Recettes : titre, catégorie, photo (appareil ou fichier, compressée), personnes, ingrédients, étapes, préparation, cuisson, repos affiché sur l'étape (sans minuteur), étiquettes de régime et d'allergènes, favori, note et appréciation personnelles.
- Le nombre de personnes recalcule les quantités affichées.
- Recherche, filtres par catégorie, étiquette et favoris.
- Import : texte collé, fichier `.txt` ou PDF (le PDF est lu dans le navigateur), ou adresse web. La page est lue par une fonction serveur : JSON-LD `schema.org/Recipe` s'il est présent, sinon extraction par l'assistant. Rien n'est enregistré avant relecture.
- Idée à partir du frigo, à relire puis à enregistrer.
- Menu (entrée, plat, dessert…), nombre de convives global ou par recette, temps total et ordre suggéré.
- Semaine : recettes assignées aux repas, qui peut alimenter la liste de courses.
- Liste de courses : quantités mises à l'échelle, ingrédients identiques fusionnés (unités normalisées), articles déjà à la maison, ajouts manuels, cases à cocher, PDF et impression. Enregistrée dans Firestore.
- Famille : création, invitation par e-mail (stockée dans Firestore, visible à la connexion avec cette adresse), partage des recettes. L'envoi d'un vrai e-mail n'est pas branché.
- Six recettes françaises d'exemple, proposées au premier livre vide, et réimportables depuis le compte.
- Export JSON du livre.

## Prérequis

- Node.js 22 ou plus récent
- Un projet [Firebase](https://console.firebase.google.com/)
- Un compte [Vercel](https://vercel.com/) relié au dépôt GitHub
- Une clé API xAI pour l'assistant (`XAI_API_KEY`)

## Installation locale

```bash
npm install
cp .env.example .env.local
```

Renseignez `.env.local` (voir plus bas), puis :

```bash
npm run dev
```

L'application est sur `http://localhost:5173`. Les routes `/api/extract`, `/api/suggest` et `/api/import-url` sont servies par Vite en développement, avec les mêmes variables que Vercel. Sans Firebase, l'écran d'accueil explique quelles variables manquent.

```bash
npm run check    # lint, types, tests, absence d'emoji
npm run build
npm run preview
```

Émulateurs Firebase (Java requis) :

```bash
npx firebase-tools emulators:start --project demo-miambox
```

Dans `.env.local`, mettez `VITE_FIREBASE_EMULATORS=1` et un `VITE_FIREBASE_PROJECT_ID` identique (`demo-miambox`). Les autres clés `VITE_FIREBASE_*` peuvent être des valeurs factices : le navigateur parle aux émulateurs.

## Configurer Firebase

1. Créez un projet Firebase.
2. Ajoutez une application Web. Copiez la configuration dans les variables `VITE_FIREBASE_*` (voir le tableau plus bas). Le bucket Storage est indispensable pour les photos.
3. **Authentication → Sign-in method**
   - Activez **E-mail/Mot de passe**.
   - Activez **Google**. Le domaine autorisé doit inclure `localhost` et le domaine Vercel.
   - Activez **Apple** en suivant la section dédiée.
4. Créez une base **Firestore** (mode production : les règles du dépôt refusent tout ce qui n'est pas prévu).
5. Activez **Storage** : bouton Get Started. Sans cette étape, le bucket n'existe pas et les photos ne partent pas. Les recettes sans photo restent enregistrées.
6. Dans Paramètres du projet → Comptes de service, générez une clé privée pour le SDK Admin. Elle sert uniquement aux fonctions `/api`. Ne la commitez pas.
7. Déployez les règles et les index :

```bash
npx firebase-tools login
npx firebase-tools use miambox-ae4c4
npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage
```

Pour le projet de production, la base Firestore doit déjà exister en mode production (règles verrouillées). Ne la recréez pas si elle est là. Une région courante pour une famille en France est `eur3`. Dans Authentication → Settings → Authorized domains, `miam-box.vercel.app` doit figurer. Un utilisateur ajouté à la main dans la console a le mot de passe saisi à ce moment-là, et l'adresse n'est confirmée que si la case E-mail vérifié est cochée. L'écran Compte, et l'écran de connexion, ont un diagnostic : domaine, fournisseur e-mail, lecture et écriture du profil.

Les fichiers sont `firestore.rules`, `firestore.indexes.json`, `storage.rules` et `firebase.json`.

Règles, en résumé :

- le document `users/{uid}` et ses recettes, catégories, notes, menu, semaines et liste de courses ne sont lisibles que par cette personne ;
- une recette privée vit dans `users/{uid}/recipes` ;
- une recette partagée vit dans `families/{id}/recipes`, lisible et modifiable par les membres ;
- le favori, la note et l'appréciation restent dans `users/{uid}/meta`, même pour une recette partagée ;
- on ne lit ni n'accepte une invitation sans une adresse confirmée (`email_verified` dans le jeton) : un compte e-mail/mot de passe non vérifié ne peut pas rejoindre une famille ;
- les photos privées sont sous `users/{uid}/photos`, les photos partagées sous `families/{id}/photos`.

## Connexion avec Apple

Il faut un compte [Apple Developer](https://developer.apple.com/account/) (programme payant).

1. **Identifiers → Services IDs** : créez un Services ID, par exemple `com.exemple.miambox.signin`. C'est l'identifiant que Firebase appelle « Services ID ».
2. Activez **Sign in with Apple** sur ce Services ID. Domaines : le domaine de production (`miambox.vercel.app` ou le vôtre) et, si vous testez en dehors de l'émulateur, le domaine d'authentification Firebase (`<projet>.firebaseapp.com`). URL de retour : `https://<projet>.firebaseapp.com/__/auth/handler`.
3. **Keys** : créez une clé avec Sign in with Apple, téléchargez le fichier `.p8` (une seule fois). Notez le Key ID et le Team ID.
4. Dans Firebase → Authentication → Apple : renseignez le Services ID, le Team ID, le Key ID et le contenu de la clé privée.
5. Dans l'application Web Firebase, le domaine Vercel doit figurer dans les domaines autorisés.

Apple ne transmet le nom qu'à la première autorisation. L'adresse peut être un relais `privaterelay.appleid.com` : l'invitation familiale doit utiliser **exactement** l'adresse du compte (affichée sur l'écran Famille). Sans adresse dans le jeton, l'invitation ne peut pas être acceptée.

Un compte créé avec une adresse et un mot de passe doit ouvrir le lien de confirmation avant d'entrer dans le livre. Google et Apple sont déjà confirmés par leur fournisseur. Dans l'émulateur Auth, aucun e-mail n'est envoyé : ouvrez l'interface des émulateurs, marquez l'adresse comme vérifiée, puis choisissez « J'ai confirmé ».

## Variables d'environnement

Localement : `.env.local`. Sur Vercel : Project Settings → Environment Variables (Production, et Preview si besoin).

| Variable | Où | Rôle |
| --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | public | Clé web Firebase |
| `VITE_FIREBASE_AUTH_DOMAIN` | public | `<projet>.firebaseapp.com` |
| `VITE_FIREBASE_PROJECT_ID` | public | Identifiant du projet |
| `VITE_FIREBASE_STORAGE_BUCKET` | public | Bucket des photos |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | public | Sender ID (config web) |
| `VITE_FIREBASE_APP_ID` | public | App ID web |
| `VITE_FIREBASE_EMULATORS` | local | `1` pour les émulateurs, vide en production |
| `FIREBASE_ADMIN_PROJECT_ID` | secret | Vérification du jeton dans `/api` |
| `FIREBASE_ADMIN_CLIENT_EMAIL` | secret | Compte de service |
| `FIREBASE_ADMIN_PRIVATE_KEY` | secret | Clé privée. Un import `.env` peut garder les guillemets et les `\n` littéraux : le serveur les corrige |
| `XAI_API_KEY` | secret | Clé xAI. Sans elle, l'import et le frigo répondent que l'assistant n'est pas configuré |
| `XAI_MODEL` | serveur | Identifiant du modèle, sans guillemets. Défaut : `grok-4.7` |

Un import de `.env.local` dans Vercel conserve parfois les guillemets autour des valeurs et écrit la clé privée avec des `\n` au lieu de vrais retours à la ligne. Le serveur retire une paire de guillemets, les espaces, et convertit `\n`. `XAI_MODEL` doit rester l'identifiant public `grok-4.7` (pas `"grok-4.7"`).

`GET /api/health` indique quelles variables sont présentes et si Firebase Admin s'initialise, sans renvoyer de secret. Les fonctions `/api` vérifient le jeton Firebase : un visiteur anonyme ne peut pas appeler l'assistant. L'API est celle d'xAI, compatible OpenAI, à `https://api.x.ai/v1/chat/completions`.

## Déployer sur Vercel

1. Poussez le dépôt sur GitHub.
2. Vercel → Add New → Project → importez le dépôt.
3. Framework : Vite. Build : `npm run build`. Dossier de sortie : `dist`. `vercel.json` le précise déjà.
4. Ajoutez les variables ci-dessus, puis déployez.
5. Dans Firebase Authentication, ajoutez le domaine Vercel (`*.vercel.app` et le domaine définitif) aux domaines autorisés.
6. Redéployez les règles si le projet Firebase vient d'être créé.

Les fonctions vivent dans `/api` (`extract`, `suggest`, `import-url`, `health`). Ce ne sont pas des routes du routeur React.

## Installer sur un téléphone

Une fois le site en HTTPS :

- **Android (Chrome)** : menu du navigateur → Installer l'application, ou Ajouter à l'écran d'accueil.
- **iPhone (Safari)** : bouton Partager → Sur l'écran d'accueil.

L'icône, le nom MiamBox et le plein écran viennent du manifeste. Au prochain déploiement, une modale propose **Mettre à jour** ou **Plus tard**. Les recettes déjà ouvertes restent lisibles hors ligne grâce au cache Firestore et au service worker (l'envoi d'une nouvelle photo demande le réseau).

## Icônes

Les fichiers ci-dessous sont les icônes de l'application (toque, livre ouvert, mot MiamBox). Les noms restent ceux-ci :

| Fichier | Taille | Usage |
| --- | --- | --- |
| `public/favicon.svg` | 96×96 dans un SVG léger | Onglet (navigateurs récents) |
| `public/favicon.ico` | 16×16, 32×32 et 48×48 | Onglet (navigateurs plus anciens) |
| `public/apple-touch-icon.png` | 180×180 | Écran d'accueil iOS |
| `public/icons/logo.svg` | 192×192 dans un SVG | Logo dans la couverture, l'écran de connexion et la configuration |
| `public/icons/icon-192.png` | 192×192 | Manifeste PWA, `purpose: any` |
| `public/icons/icon-512.png` | 512×512 | Manifeste PWA, `purpose: any` |
| `public/icons/icon-maskable-192.png` | 192×192 | Manifeste PWA, `purpose: maskable` (fond orange plein, dessin dans la zone sûre) |
| `public/icons/icon-maskable-512.png` | 512×512 | Manifeste PWA, `purpose: maskable` |

`npm run icons` ne les écrase pas : il s'arrête, sauf si vous le relancez avec `MIAMBOX_REGENERATE_PLACEHOLDERS=1`, ce qui redessine seulement les anciens placeholders (cocotte or sur fond bleu).

## À faire de votre côté

- Créer le projet Firebase, activer les fournisseurs (y compris Apple), déployer les règles.
- Renseigner les variables Vercel, dont la clé Admin et `XAI_API_KEY`.
- Ajouter le domaine de production aux domaines autorisés Firebase.
- L'e-mail d'invitation n'est pas envoyé : la personne voit l'invitation en se connectant avec la bonne adresse.
