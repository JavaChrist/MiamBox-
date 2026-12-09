const AUTH_MESSAGES: Record<string, string> = {
  "auth/invalid-email": "Cette adresse électronique est invalide.",
  "auth/user-disabled": "Ce compte est désactivé.",
  "auth/user-not-found": "Aucun compte ne correspond à ces identifiants.",
  "auth/wrong-password": "Mot de passe incorrect.",
  "auth/invalid-credential": "Adresse ou mot de passe incorrect.",
  "auth/email-already-in-use": "Un compte existe déjà avec cette adresse.",
  "auth/weak-password": "Le mot de passe doit contenir au moins 8 caractères.",
  "auth/popup-closed-by-user": "La fenêtre de connexion a été fermée.",
  "auth/cancelled-popup-request": "La fenêtre de connexion a été fermée.",
  "auth/too-many-requests": "Trop de tentatives. Réessayez dans quelques minutes.",
  "auth/network-request-failed": "Connexion impossible. Vérifiez le réseau.",
  "auth/unauthorized-domain": "Ce domaine n'est pas autorisé dans Firebase Authentication.",
  "auth/operation-not-allowed": "Ce mode de connexion n'est pas activé dans la console Firebase.",
  "auth/account-exists-with-different-credential": "Un compte existe déjà avec cette adresse, via un autre mode de connexion.",
  "auth/missing-or-invalid-nonce": "La connexion Apple a échoué. Réessayez.",
  "auth/popup-blocked": "Le navigateur a bloqué la fenêtre de connexion.",
  "permission-denied": "Vous n'avez pas accès à ces données.",
  unavailable: "Connexion instable. Réessayez : les recettes déjà ouvertes restent disponibles hors ligne.",
  unauthenticated: "Connectez-vous pour continuer.",
};

export class AppError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppError";
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof AppError) return error.message;
  if (typeof error === "object" && error && "code" in error) {
    const code = String((error as { code: unknown }).code);
    const known = AUTH_MESSAGES[code] ?? AUTH_MESSAGES[code.replace(/^firestore\//, "")];
    if (known) return known;
  }
  if (error instanceof Error && error.message && !/firebase|internal|indexeddb/i.test(error.message)) return error.message;
  return "Une erreur est survenue. Réessayez.";
}
