import type { User } from "firebase/auth";
import { collection, doc, getDoc, getDocs, setDoc, updateDoc } from "firebase/firestore";
import { DEFAULT_CATEGORIES } from "@/lib/types";
import { requireDb } from "./firebase";

export async function ensureUser(user: User): Promise<void> {
  const ref = doc(requireDb(), "users", user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return;
  await setDoc(ref, {
    email: (user.email ?? "").toLowerCase(),
    displayName: user.displayName ?? "",
    photoURL: user.photoURL ?? "",
    familyId: null,
    createdAt: Date.now(),
    defaultsCreated: false,
    seedPrompted: false,
  });
}

export async function ensureDefaultCategories(uid: string): Promise<void> {
  const db = requireDb();
  const userRef = doc(db, "users", uid);
  const snap = await getDoc(userRef);
  if (snap.data()?.defaultsCreated) return;
  const existing = await getDocs(collection(db, "users", uid, "categories"));
  if (existing.empty) {
    await Promise.all(
      DEFAULT_CATEGORIES.map((name, index) => setDoc(doc(db, "users", uid, "categories", `default-${index}`), { name, sortOrder: index })),
    );
  }
  await updateDoc(userRef, { defaultsCreated: true });
}
