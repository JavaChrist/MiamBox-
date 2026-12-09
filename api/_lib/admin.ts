import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { HttpError } from "./http";

if (typeof window !== "undefined") throw new Error("firebase-admin est réservé au serveur");

let app: App | null = null;

function adminApp(): App {
  if (app) return app;
  const existing = getApps()[0];
  if (existing) return (app = existing);
  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
  if (!projectId) throw new HttpError(503, "L'assistant n'est pas configuré (FIREBASE_ADMIN_PROJECT_ID).");
  if (process.env.FIRESTORE_EMULATOR_HOST) return (app = initializeApp({ projectId }));
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!clientEmail || !privateKey) throw new HttpError(503, "L'assistant n'est pas configuré (identifiants Firebase Admin).");
  return (app = initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId }));
}

export function adminAuth(): Auth {
  return getAuth(adminApp());
}
