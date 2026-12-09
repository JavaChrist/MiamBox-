import { firebaseCode } from "@/lib/auth-errors";

export const STORE_UNREACHABLE = "Firestore est injoignable. Un bloqueur de publicité peut couper la connexion. Les recettes déjà ouvertes restent disponibles.";

const listeners = new Set<(message: string | null) => void>();

function emit(message: string | null): void {
  for (const listener of listeners) listener(message);
}

export function subscribeStoreStatus(listener: (message: string | null) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function reportStoreStatus(error: unknown | null): void {
  if (!error) {
    emit(null);
    return;
  }
  const code = firebaseCode(error).replace(/^firestore\//, "");
  if (code === "unavailable" || code === "deadline-exceeded") emit(STORE_UNREACHABLE);
}
