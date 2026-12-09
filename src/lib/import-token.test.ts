import { describe, expect, it } from "vitest";
import { hashImportToken, isTokenHash, randomImportToken } from "./import-token";

describe("jeton d'import", () => {
  it("produit un secret et une empreinte stable, sans les confondre", async () => {
    const token = randomImportToken();
    expect(token).toHaveLength(64);
    expect(isTokenHash(token)).toBe(true);
    const hash = await hashImportToken(token);
    expect(hash).toHaveLength(64);
    expect(hash).not.toBe(token);
    expect(await hashImportToken(`  ${token}  `)).toBe(hash);
    expect(isTokenHash("pas-un-hash")).toBe(false);
  });
});
