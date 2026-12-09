/** Jeton d'import : 32 octets aléatoires, affiché une seule fois. Seule son empreinte est stockée. */
export function randomImportToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function hashImportToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token.trim()));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function isTokenHash(value: string): boolean {
  return /^[a-f0-9]{64}$/.test(value);
}
