import { describe, expect, it } from "vitest";
import { readEnvValue, readPrivateKey } from "./env-value";

describe("variables importées depuis un .env", () => {
  it("retire les guillemets et les espaces autour du modèle", () => {
    expect(readEnvValue(' "grok-4.7" ')).toBe("grok-4.7");
    expect(readEnvValue("'grok-4.7'")).toBe("grok-4.7");
    expect(readEnvValue("  grok-4.7  ")).toBe("grok-4.7");
  });

  it("restitue une clé PEM dont les retours sont écrits \\n, même entre guillemets", () => {
    const raw = '"-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----\\n"';
    const key = readPrivateKey(raw);
    expect(key.startsWith("-----BEGIN PRIVATE KEY-----\n")).toBe(true);
    expect(key).toContain("\nABC\n");
    expect(key.includes("\\n")).toBe(false);
    expect(key.startsWith('"')).toBe(false);
  });
});
