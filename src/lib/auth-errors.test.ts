import { describe, expect, it } from "vitest";
import { describeFirebaseError, domainAllowed, interpretPasswordProbe, storageNotReady } from "./auth-errors";

describe("messages Firebase Auth", () => {
  it("distingue un fournisseur désactivé d'un mot de passe incorrect", () => {
    expect(describeFirebaseError({ code: "auth/operation-not-allowed" }, "email")).toBe("La connexion par e-mail n'est pas activée dans Firebase.");
    expect(describeFirebaseError({ code: "auth/operation-not-allowed" }, "google")).toBe("La connexion Google n'est pas activée dans Firebase.");
    expect(describeFirebaseError({ code: "auth/operation-not-allowed" }, "apple")).toBe("La connexion Apple n'est pas activée dans Firebase.");
    expect(describeFirebaseError({ code: "auth/invalid-credential" })).toContain("mot de passe");
    expect(describeFirebaseError({ code: "auth/email-already-in-use" })).toContain("existe déjà");
  });

  it("affiche un code inconnu au lieu de le traiter comme un mot de passe incorrect", () => {
    const message = describeFirebaseError({ code: "auth/something-new" });
    expect(message).toBe("Erreur auth/something-new.");
    expect(message).not.toContain("incorrect");
  });

  it("nomme l'assertion Firestore au lieu d'un message vide", () => {
    const error = new Error("FIRESTORE (11.10.0) INTERNAL ASSERTION FAILED: Unexpected state (ID: ca9)");
    expect(describeFirebaseError(error)).toBe("Erreur interne Firestore (ca9). Rechargez la page.");
  });

  it("reconnaît un domaine autorisé et l'état du fournisseur e-mail", () => {
    expect(domainAllowed(["localhost", "miam-box.vercel.app"], "miam-box.vercel.app")).toBe(true);
    expect(domainAllowed(["localhost"], "miam-box.vercel.app")).toBe(false);
    expect(interpretPasswordProbe("INVALID_LOGIN_CREDENTIALS")).toBe("activée");
    expect(interpretPasswordProbe("OPERATION_NOT_ALLOWED : The identity provider configuration is disabled.")).toContain("n'est pas activée");
  });

  it("explique un Storage absent au lieu d'un échec brut", () => {
    const missing = { code: "storage/unknown", message: "Firebase Storage: An unknown error occurred", status: 404, serverResponse: "Not Found." };
    expect(storageNotReady(missing)).toBe(true);
    expect(describeFirebaseError(missing)).toContain("La photo n'a pas pu être envoyée");
    expect(describeFirebaseError({ code: "storage/unauthorized" })).toContain("refusé");
    expect(storageNotReady({ code: "storage/bucket-not-found" })).toBe(true);
    expect(describeFirebaseError({ code: "storage/quota-exceeded" })).toContain("plein");
  });
});
