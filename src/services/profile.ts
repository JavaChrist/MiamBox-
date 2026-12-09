import type { User } from "firebase/auth";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { legacySectionId, SECTION_TREE, sectionName } from "@/lib/sections";
import { fold } from "@/lib/units";
import { requireDb } from "./firebase";

export const BOOK_VERSION = 2;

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

/** Crée l'arbre des sections et range les anciennes catégories plates dedans. */
export async function ensureBook(uid: string): Promise<void> {
  const db = requireDb();
  const bookRef = doc(db, "users", uid, "data", "book");
  const book = await getDoc(bookRef);
  if (book.data()?.sectionsVersion === BOOK_VERSION) return;

  await Promise.all(
    SECTION_TREE.map((node) =>
      setDoc(doc(db, "users", uid, "categories", node.id), { name: node.name, parentId: node.parentId, sortOrder: node.sortOrder }, { merge: true }),
    ),
  );

  const existing = await getDocs(collection(db, "users", uid, "categories"));
  const nameById = new Map(existing.docs.map((item) => [item.id, String(item.data().name ?? "")]));
  const user = await getDoc(doc(db, "users", uid));
  const familyId = user.data()?.familyId ? String(user.data()?.familyId) : null;
  const groups = [await getDocs(collection(db, "users", uid, "recipes"))];
  if (familyId) {
    try {
      groups.push(await getDocs(collection(db, "families", familyId, "recipes")));
    } catch {
      /* Le livre familial n'est pas lisible pour le moment. */
    }
  }

  let batch = writeBatch(db);
  let count = 0;
  const flush = async () => {
    if (!count) return;
    await batch.commit();
    batch = writeBatch(db);
    count = 0;
  };
  for (const group of groups) {
    for (const item of group.docs) {
      if (item.data().ownerId !== uid) continue;
      const currentId = item.data().categoryId ? String(item.data().categoryId) : "";
      if (currentId.startsWith("section-")) continue;
      const name = nameById.get(currentId) || String(item.data().categoryName ?? "");
      const nextId = legacySectionId(name);
      if (!nextId) continue;
      batch.update(item.ref, { categoryId: nextId, categoryName: sectionName(nextId), updatedAt: Date.now() });
      count += 1;
      if (count >= 400) await flush();
    }
  }
  await flush();

  for (const item of existing.docs) {
    if (item.id.startsWith("section-")) continue;
    const name = String(item.data().name ?? "");
    if (legacySectionId(name) || SECTION_TREE.some((node) => fold(node.name) === fold(name))) {
      await deleteDoc(item.ref);
      continue;
    }
    if (item.data().parentId === undefined) {
      await setDoc(item.ref, { parentId: null }, { merge: true });
    }
  }

  await setDoc(bookRef, { sectionsVersion: BOOK_VERSION }, { merge: true });
  if (!user.data()?.defaultsCreated) await updateDoc(doc(db, "users", uid), { defaultsCreated: true });
}
