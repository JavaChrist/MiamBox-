import { initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from "firebase/firestore";
import { connectStorageEmulator, getStorage, type FirebaseStorage } from "firebase/storage";
import { AppError } from "./errors";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const firebaseReady = Boolean(config.apiKey && config.authDomain && config.projectId && config.storageBucket && config.appId);

const app: FirebaseApp | null = firebaseReady ? initializeApp(config) : null;

function createDb(firebaseApp: FirebaseApp): Firestore {
  const network = { experimentalAutoDetectLongPolling: true };
  try {
    return initializeFirestore(firebaseApp, {
      ...network,
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    try {
      return initializeFirestore(firebaseApp, network);
    } catch {
      return getFirestore(firebaseApp);
    }
  }
}

export const auth: Auth | null = app ? getAuth(app) : null;
export const db: Firestore | null = app ? createDb(app) : null;
export const storage: FirebaseStorage | null = app ? getStorage(app) : null;

if (app && auth && db && storage && import.meta.env.VITE_FIREBASE_EMULATORS === "1") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectStorageEmulator(storage, "127.0.0.1", 9199);
}

export function requireAuth(): Auth {
  if (!auth) throw new AppError("Firebase n'est pas configuré.");
  return auth;
}

export function requireDb(): Firestore {
  if (!db) throw new AppError("Firebase n'est pas configuré.");
  return db;
}

export function requireBucket(): FirebaseStorage {
  if (!storage) throw new AppError("Firebase Storage n'est pas configuré.");
  return storage;
}
