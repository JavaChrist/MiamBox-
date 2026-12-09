import { deleteDoc, doc, getDoc, setDoc } from "firebase/firestore";
import { hashImportToken, randomImportToken } from "@/lib/import-token";
import { requireDb } from "./firebase";

export async function readImportToken(uid: string): Promise<{ tokenHash: string; createdAt: number } | null> {
  const snap = await getDoc(doc(requireDb(), "users", uid, "private", "importToken"));
  if (!snap.exists()) return null;
  const tokenHash = String(snap.data().tokenHash ?? "");
  if (!tokenHash) return null;
  return { tokenHash, createdAt: Number(snap.data().createdAt ?? 0) };
}

/** Remplace l'ancien jeton. Le secret renvoyé ne sera plus jamais relu. */
export async function issueImportToken(uid: string): Promise<string> {
  const db = requireDb();
  const token = randomImportToken();
  const tokenHash = await hashImportToken(token);
  const current = await readImportToken(uid);
  if (current?.tokenHash && current.tokenHash !== tokenHash) {
    await deleteDoc(doc(db, "importTokens", current.tokenHash));
  }
  const createdAt = Date.now();
  await setDoc(doc(db, "importTokens", tokenHash), { uid, createdAt });
  await setDoc(doc(db, "users", uid, "private", "importToken"), { tokenHash, createdAt });
  return token;
}

export async function revokeImportToken(uid: string): Promise<void> {
  const db = requireDb();
  const current = await readImportToken(uid);
  if (current?.tokenHash) await deleteDoc(doc(db, "importTokens", current.tokenHash));
  await deleteDoc(doc(db, "users", uid, "private", "importToken"));
}
