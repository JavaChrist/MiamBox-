import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { readEnvValue, readPrivateKey } from "../../src/lib/env-value.js";
import { HttpError } from "./http.js";

if (typeof window !== "undefined") throw new Error("firebase-admin est réservé au serveur");

let app: App | null = null;

export { readPrivateKey as normalizePrivateKey };

function adminApp(): App {
  if (app) return app;
  const existing = getApps()[0];
  if (existing) return (app = existing);
  const projectId = readEnvValue(process.env.FIREBASE_ADMIN_PROJECT_ID);
  if (!projectId) throw new HttpError(503, "FIREBASE_ADMIN_PROJECT_ID manquant sur le serveur.");
  if (process.env.FIRESTORE_EMULATOR_HOST) return (app = initializeApp({ projectId }));
  const clientEmail = readEnvValue(process.env.FIREBASE_ADMIN_CLIENT_EMAIL);
  const privateKey = readPrivateKey(process.env.FIREBASE_ADMIN_PRIVATE_KEY);
  if (!clientEmail || !privateKey) throw new HttpError(503, "Identifiants Firebase Admin manquants sur le serveur.");
  if (!privateKey.includes("BEGIN PRIVATE KEY")) {
    console.error("FIREBASE_ADMIN_PRIVATE_KEY ne contient pas d'en-tête PEM après nettoyage.");
    throw new HttpError(503, "FIREBASE_ADMIN_PRIVATE_KEY est illisible. Retirez les guillemets et gardez les retours à la ligne sous la forme \\n.");
  }
  try {
    return (app = initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId }));
  } catch (error) {
    console.error("Initialisation Firebase Admin impossible", error);
    throw new HttpError(503, "FIREBASE_ADMIN_PRIVATE_KEY est illisible. Retirez les guillemets et gardez les retours à la ligne sous la forme \\n.");
  }
}

export function adminAuth(): Auth {
  return getAuth(adminApp());
}

export function adminFirestore(): Firestore {
  return getFirestore(adminApp());
}

export function adminRecipeBucket() {
  return getStorage(adminApp()).bucket("miambox-ae4c4.firebasestorage.app");
}

export function adminReady(): { ok: boolean; detail: string } {
  try {
    adminAuth();
    return { ok: true, detail: "ok" };
  } catch (error) {
    console.error("Firebase Admin indisponible", error);
    return { ok: false, detail: error instanceof HttpError ? error.message : "echec" };
  }
}
