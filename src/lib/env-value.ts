/** Valeur telle que Vercel la garde après un import de .env : guillemets, espaces, \\n. */
export function readEnvValue(raw: string | undefined): string {
  if (!raw) return "";
  let value = raw.replace(/^\uFEFF/, "").trim();
  for (let pass = 0; pass < 2; pass += 1) {
    const quoted =
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2);
    if (!quoted) break;
    value = value.slice(1, -1).trim();
  }
  return value;
}

/** Clé PEM : retire les guillemets, puis transforme les \\n littéraux en vrais retours à la ligne. */
export function readPrivateKey(raw: string | undefined): string {
  let key = readEnvValue(raw);
  for (let pass = 0; pass < 3 && key.includes("\\n"); pass += 1) key = key.replace(/\\n/g, "\n");
  return key.replace(/\r/g, "").trim();
}
