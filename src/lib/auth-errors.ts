export type SignInMethod = "email" | "google" | "apple";

const MESSAGES: Record<string, string> = {
  "auth/admin-restricted-operation": "Cette opération est réservée à un administrateur Firebase.",
  "auth/app-not-authorized": "Cette application n'est pas autorisée pour cette clé Firebase.",
  "auth/captcha-check-failed": "La vérification anti-robot a échoué. Réessayez.",
  "auth/code-expired": "Le code a expiré. Demandez-en un nouveau.",
  "auth/credential-already-in-use": "Ces identifiants sont déjà liés à un autre compte.",
  "auth/email-already-in-use": "Un compte existe déjà avec cette adresse. Connectez-vous, ou choisissez Mot de passe oublié.",
  "auth/expired-action-code": "Ce lien n'est plus valable. Demandez-en un nouveau.",
  "auth/invalid-action-code": "Ce lien n'est pas valable.",
  "auth/invalid-api-key": "La clé Firebase du site est refusée.",
  "auth/invalid-credential": "Adresse ou mot de passe incorrect. Pour un compte créé dans la console Firebase, utilisez le mot de passe saisi à la création.",
  "auth/invalid-email": "Cette adresse électronique est invalide.",
  "auth/invalid-login-credentials": "Adresse ou mot de passe incorrect. Pour un compte créé dans la console Firebase, utilisez le mot de passe saisi à la création.",
  "auth/invalid-oauth-client-id": "Le client OAuth n'est pas configuré dans Firebase.",
  "auth/invalid-oauth-provider": "Ce fournisseur de connexion n'est pas configuré dans Firebase.",
  "auth/account-exists-with-different-credential": "Un compte existe déjà avec cette adresse, via un autre mode de connexion.",
  "auth/missing-password": "Indiquez un mot de passe.",
  "auth/missing-or-invalid-nonce": "La connexion Apple a échoué. Réessayez.",
  "auth/network-request-failed": "Connexion impossible. Vérifiez le réseau.",
  "auth/popup-blocked": "Le navigateur a bloqué la fenêtre de connexion.",
  "auth/popup-closed-by-user": "La fenêtre de connexion a été fermée.",
  "auth/cancelled-popup-request": "La fenêtre de connexion a été fermée.",
  "auth/redirect-cancelled-by-user": "La connexion a été annulée.",
  "auth/requires-recent-login": "Reconnectez-vous, puis réessayez.",
  "auth/too-many-requests": "Trop de tentatives. Réessayez dans quelques minutes.",
  "auth/unauthorized-domain": "Ce domaine n'est pas autorisé dans Firebase Authentication. Ajoutez-le dans Authentication, Settings, Authorized domains.",
  "auth/unauthorized-continue-uri": "L'adresse de retour n'est pas autorisée dans Firebase.",
  "auth/user-disabled": "Ce compte est désactivé.",
  "auth/user-not-found": "Aucun compte ne correspond à ces identifiants.",
  "auth/user-token-expired": "La session a expiré. Reconnectez-vous.",
  "auth/weak-password": "Le mot de passe doit contenir au moins 8 caractères.",
  "auth/web-storage-unsupported": "Ce navigateur bloque le stockage nécessaire à la connexion.",
  "auth/operation-not-supported-in-this-environment": "Cette fenêtre de connexion n'est pas disponible ici.",
  "auth/wrong-password": "Mot de passe incorrect.",
  "auth/timeout": "Délai dépassé. Réessayez.",
  "permission-denied": "Firestore a refusé l'opération (permission-denied).",
  "not-found": "Le document demandé n'existe pas (not-found).",
  unavailable: "Firestore est injoignable. Un bloqueur de publicité peut couper la connexion.",
  "deadline-exceeded": "Firestore n'a pas répondu à temps.",
  unauthenticated: "Connectez-vous pour continuer.",
};

export function firebaseCode(error: unknown): string {
  if (typeof error === "object" && error && "code" in error && (error as { code: unknown }).code != null) {
    const code = String((error as { code: unknown }).code).trim();
    return code;
  }
  return "";
}

function operationNotAllowed(method?: SignInMethod): string {
  if (method === "email") return "La connexion par e-mail n'est pas activée dans Firebase.";
  if (method === "google") return "La connexion Google n'est pas activée dans Firebase.";
  if (method === "apple") return "La connexion Apple n'est pas activée dans Firebase.";
  return "Ce mode de connexion n'est pas activé dans Firebase.";
}

/** Message français. Un code inconnu est affiché tel quel, jamais comme un mot de passe incorrect. */
export function describeFirebaseError(error: unknown, method?: SignInMethod): string {
  if (error instanceof Error && error.name === "AppError") return error.message;
  if (error instanceof Error && /INTERNAL ASSERTION FAILED/i.test(error.message)) {
    const id = error.message.match(/ID:\s*([a-z0-9]+)/i)?.[1] ?? "interne";
    return `Erreur interne Firestore (${id}). Rechargez la page.`;
  }
  const code = firebaseCode(error);
  if (code === "auth/operation-not-allowed" || code === "operation-not-allowed") return operationNotAllowed(method);
  const known = MESSAGES[code] ?? MESSAGES[code.replace(/^firestore\//, "")];
  if (known) return known;
  if (code.startsWith("storage/")) return storagePhotoMessage(error);
  if (code) return `Erreur ${code}.`;
  if (error instanceof Error && error.message && !/firebase|internal|indexeddb/i.test(error.message)) return error.message;
  return "Une erreur est survenue. Réessayez.";
}

export function domainAllowed(domains: string[], hostname: string): boolean {
  const host = hostname.toLowerCase();
  return domains.some((item) => item.toLowerCase() === host);
}

const STORAGE_NOT_READY = new Set([
  "bucket-not-found",
  "project-not-found",
  "no-default-bucket",
  "invalid-default-bucket",
  "object-not-found",
  "unknown",
  "unauthorized",
  "unauthorized-app",
]);

export const STORAGE_NOT_READY_MESSAGE =
  "Firebase Storage n'est pas encore activé. Dans la console Firebase, ouvrez Storage et choisissez Get Started, puis déployez storage.rules.";

function serverText(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  const server = typeof error === "object" && error && "serverResponse" in error ? String((error as { serverResponse: unknown }).serverResponse ?? "") : "";
  const status = typeof error === "object" && error && "status" in error ? String((error as { status: unknown }).status ?? "") : "";
  return `${message} ${server} ${status}`.toLowerCase();
}

/** Le bucket n'existe pas, ou les règles le refusent tant que Storage n'a pas été démarré. */
export function storageNotReady(error: unknown): boolean {
  const code = firebaseCode(error).replace(/^storage\//, "");
  if (STORAGE_NOT_READY.has(code)) return true;
  const text = serverText(error);
  return text.includes("bucket does not exist") || text.includes("specified bucket");
}

function storageTrace(error: unknown): string {
  const code = firebaseCode(error) || "sans-code";
  const status = typeof error === "object" && error && "status" in error ? Number((error as { status: unknown }).status) : 0;
  const server = typeof error === "object" && error && "serverResponse" in error ? String((error as { serverResponse: unknown }).serverResponse ?? "").replace(/\s+/g, " ").slice(0, 160) : "";
  return [code, status ? `HTTP ${status}` : "", server].filter(Boolean).join(" · ");
}

export function storagePhotoMessage(error: unknown): string {
  const code = firebaseCode(error).replace(/^storage\//, "");
  const lead = "La photo n'a pas pu être envoyée.";
  const trace = `Code : ${storageTrace(error)}.`;
  if (code === "unauthorized" || code === "unauthorized-app") {
    return `${lead} Firebase Storage a refusé l'envoi (storage/${code}). ${trace}`;
  }
  if (code === "quota-exceeded") return `${lead} L'espace photo Firebase est plein. ${trace}`;
  if (code === "retry-limit-exceeded" || code === "canceled") return `${lead} L'envoi a été interrompu. Réessayez. ${trace}`;
  if (code === "unauthenticated") return `${lead} Connectez-vous pour envoyer une photo. ${trace}`;
  if (
    code === "bucket-not-found" ||
    code === "project-not-found" ||
    code === "no-default-bucket" ||
    code === "invalid-default-bucket" ||
    code === "unknown" ||
    code === "object-not-found" ||
    storageNotReady(error)
  ) {
    return `${lead} ${STORAGE_NOT_READY_MESSAGE} ${trace}`;
  }
  if (code) return `${lead} (storage/${code}). ${trace}`;
  if (error instanceof Error && error.name === "AppError") return `${lead} ${error.message} ${trace}`;
  return `${lead} Réessayez, ou enregistrez la recette sans la photo. ${trace}`;
}

/** Interprète la réponse REST de accounts:signInWithPassword, sans ouvrir de session. */
export function interpretPasswordProbe(message: string): string {
  if (message.includes("OPERATION_NOT_ALLOWED")) return "La connexion par e-mail n'est pas activée dans Firebase.";
  if (/INVALID_LOGIN_CREDENTIALS|EMAIL_NOT_FOUND|INVALID_PASSWORD|MISSING_PASSWORD/.test(message)) return "activée";
  if (/API_KEY_INVALID|API key not valid|INVALID_API_KEY/.test(message)) return "clé API refusée";
  if (!message.trim()) return "réponse vide";
  return message.trim();
}
