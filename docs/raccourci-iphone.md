# Envoyer une note iPhone à MiamBox

Le raccourci envoie le texte et une photo déjà réduite à `https://miam-box.vercel.app/api/shortcut-import`. Le jeton se crée dans MiamBox, écran Compte, section « Raccourci iPhone ». Il ne s'affiche qu'une fois. Seule son empreinte est enregistrée.

La photo doit faire au plus environ 4 Mo. Le raccourci la réduit à 1600 pixels de large et la convertit en JPEG avant l'envoi.

## Créer le raccourci

1. Ouvrez l'app **Raccourcis**, touchez **+**, et nommez le raccourci **Envoyer à MiamBox**.
2. Touchez l'icône de réglages du raccourci. Activez **Afficher dans la feuille de partage**.
3. Dans **Types acceptés**, gardez **Texte** et **Images**. Décochez le reste.
4. Ajoutez **Obtenir le texte de l'entrée du raccourci**. S'il n'y a pas de texte, le raccourci s'arrête.
5. Ajoutez **Obtenir les images de l'entrée du raccourci**.
6. Ajoutez **Si** : il y a des images.
   - **Redimensionner l'image**, largeur **1600**.
   - **Convertir l'image** en **JPEG**.
   - **Encoder en Base64**, sans saut de ligne.
7. Ajoutez **Obtenir le contenu de l'URL**.
   - URL : `https://miam-box.vercel.app/api/shortcut-import`
   - Méthode : **POST**
   - En-tête `Authorization` : `Bearer` suivi d'un espace et du jeton copié dans MiamBox.
   - En-tête `Content-Type` : `application/json`
   - Corps de la requête : **JSON**, avec
     - `text` : le texte de la note
     - `image` : le Base64 (laissez vide s'il n'y a pas de photo)
     - `imageType` : `image/jpeg`
8. Ajoutez **Obtenir le dictionnaire à partir de l'entrée**, puis **Obtenir la valeur** de la clé `title` dans le dictionnaire. Si `ok` n'est pas vrai, affichez plutôt la clé `error`.
9. Ajoutez **Afficher une notification** : « Recette importée » et le titre.

## S'en servir

Dans Notes, ouvrez la recette, touchez Partager, puis **Envoyer à MiamBox**. La recette arrive dans le livre, privée. Si MiamBox ne reconnaît pas la section proposée, elle est rangée dans **A classer**.

Pour couper l'accès, dans MiamBox choisissez **Révoquer le jeton**, puis créez-en un autre et mettez à jour l'en-tête du raccourci.
