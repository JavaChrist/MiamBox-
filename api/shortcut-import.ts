import { randomUUID } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";
import { hashImportToken, isTokenHash } from "../src/lib/import-token.js";
import { normalizeDraft } from "../src/lib/recipe-draft.js";
import { fold } from "../src/lib/units.js";
import { adminFirestore, adminRecipeBucket } from "./_lib/admin.js";
import { askRecipe } from "./_lib/grok.js";
import { HttpError } from "./_lib/http.js";

const MAX_BODY = 4_500_000;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 12;
const hits = new Map<string, number[]>();

function tooMany(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_HITS) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  return false;
}

function bearer(header: string | string[] | undefined): string {
  const value = Array.isArray(header) ? header[0] : header;
  if (!value?.toLowerCase().startsWith("bearer ")) return "";
  return value.slice("bearer ".length).trim();
}

function downloadUrl(path: string, token: string): string {
  const object = encodeURIComponent(path);
  return `https://firebasestorage.googleapis.com/v0/b/miambox-ae4c4.firebasestorage.app/o/${object}?alt=media&token=${token}`;
}

async function categoryFor(uid: string, guessed: string): Promise<{ categoryId: string; categoryName: string }> {
  const db = adminFirestore();
  const snap = await db.collection(`users/${uid}/categories`).get();
  const wanted = fold(guessed);
  const match = wanted ? snap.docs.find((item) => fold(String(item.data().name ?? "")) === wanted) : undefined;
  if (match) return { categoryId: match.id, categoryName: String(match.data().name ?? guessed) };
  const inbox = snap.docs.find((item) => fold(String(item.data().name ?? "")) === "a classer");
  if (inbox) return { categoryId: inbox.id, categoryName: String(inbox.data().name ?? "À classer") };
  const ref = db.collection(`users/${uid}/categories`).doc("section-a-classer");
  await ref.set({ name: "À classer", parentId: null, sortOrder: 1000 }, { merge: true });
  return { categoryId: ref.id, categoryName: "À classer" };
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Méthode refusée." });
    return;
  }
  const length = Number(req.headers["content-length"] ?? 0);
  if (length > MAX_BODY) {
    res.status(413).json({ ok: false, error: "La photo est trop lourde. Le raccourci doit d'abord la réduire à 1600 pixels." });
    return;
  }
  try {
    const token = bearer(req.headers.authorization);
    if (token.length < 32) throw new HttpError(401, "Jeton d'import manquant.");
    const tokenHash = await hashImportToken(token);
    if (!isTokenHash(tokenHash)) throw new HttpError(401, "Jeton d'import refusé.");
    const tokenDoc = await adminFirestore().collection("importTokens").doc(tokenHash).get();
    const uid = tokenDoc.exists ? String(tokenDoc.data()?.uid ?? "") : "";
    if (!uid) throw new HttpError(401, "Jeton d'import refusé.");
    if (tooMany(uid)) throw new HttpError(429, "Trop d'imports. Réessayez dans quelques minutes.");

    const body = req.body && typeof req.body === "object" ? (req.body as Record<string, unknown>) : {};
    const text = String(body.text ?? "");
    if (text.trim().length < 20) throw new HttpError(400, "Le texte est trop court pour en tirer une recette.");
    const image = typeof body.image === "string" ? body.image.replace(/^data:[^,]*,/, "").replace(/\s/g, "") : "";
    if (image.length > MAX_BODY) throw new HttpError(413, "La photo est trop lourde. Le raccourci doit d'abord la réduire à 1600 pixels.");

    const draft = normalizeDraft(await askRecipe(`Extrais la recette suivante, sans rien inventer :\n\n${text.slice(0, 20000)}`));
    const place = await categoryFor(uid, draft.categoryName);
    const id = randomUUID();
    let photoUrl: string | null = null;
    let photoPath: string | null = null;
    if (image) {
      const buffer = Buffer.from(image, "base64");
      if (!buffer.length || buffer.length > 4_000_000) throw new HttpError(413, "La photo est trop lourde. Le raccourci doit d'abord la réduire à 1600 pixels.");
      photoPath = `users/${uid}/photos/${id}.jpg`;
      const downloadToken = randomUUID();
      await adminRecipeBucket().file(photoPath).save(buffer, {
        resumable: false,
        contentType: "image/jpeg",
        metadata: { metadata: { firebaseStorageDownloadTokens: downloadToken } },
      });
      photoUrl = downloadUrl(photoPath, downloadToken);
    }
    const now = Date.now();
    await adminFirestore().collection(`users/${uid}/recipes`).doc(id).set({
      ownerId: uid,
      familyId: null,
      shared: false,
      title: draft.title,
      categoryId: place.categoryId,
      categoryName: place.categoryName,
      photoUrl,
      photoPath,
      servings: draft.servings,
      ingredients: draft.ingredients,
      steps: draft.steps,
      prepMinutes: draft.prepMinutes,
      cookMinutes: draft.cookMinutes,
      restMinutes: draft.restMinutes,
      difficulty: draft.difficulty,
      cost: draft.cost,
      tags: draft.tags,
      meals: draft.meals,
      createdAt: now,
      updatedAt: now,
    });
    res.status(200).json({ ok: true, title: draft.title });
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    const message = error instanceof HttpError ? error.message : "L'import n'a pas abouti.";
    if (!(error instanceof HttpError)) console.error("Import raccourci", error);
    res.status(status).json({ ok: false, error: message });
  }
}
