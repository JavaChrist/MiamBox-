import { describe, expect, it } from "vitest";
import { accountInitials, greetingLine, greetingName } from "./greeting";

describe("salut et initiales", () => {
  it("prend le prénom du profil, puis celui du compte", () => {
    expect(greetingName("Camille Martin", "Autre")).toBe("Camille");
    expect(greetingName("  ", "Jean-Pierre Dupont")).toBe("Jean-Pierre");
    expect(greetingLine("Camille Martin", "")).toBe("Bonjour Camille");
  });

  it("ne montre jamais l'adresse", () => {
    expect(greetingName("camille@example.com", "camille@example.com")).toBe("");
    expect(greetingLine("", "camille@example.com")).toBe("Bonjour");
    expect(accountInitials("camille@example.com", "camille@example.com")).toBe("C");
  });

  it("forme une ou deux initiales", () => {
    expect(accountInitials("Camille Martin", "a@b.c")).toBe("CM");
    expect(accountInitials("Émile", "")).toBe("ÉM");
    expect(accountInitials("", "jean.dupont@example.com")).toBe("J");
    expect(accountInitials("   ", "")).toBe("");
  });
});
