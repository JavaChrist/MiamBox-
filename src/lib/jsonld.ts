function decodeHtml(value: string): string {
  return value
    .replace(/&quot;/gi, '"')
    .replace(/&#34;/g, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&amp;/gi, "&");
}

/** Extrait les blocs schema.org JSON-LD d'une page HTML. */
export function extractJsonLd(html: string): unknown[] {
  const found: unknown[] = [];
  for (const match of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    const candidates = [raw, decodeHtml(raw)];
    for (const candidate of candidates) {
      try {
        found.push(JSON.parse(candidate) as unknown);
        break;
      } catch {
        /* essai suivant */
      }
    }
  }
  return found;
}

/** Page interstitielle (Cloudflare, consentement) sans le contenu demandé. */
export function looksLikeBlockedPage(html: string, headers?: { get(name: string): string | null }): boolean {
  if (headers?.get("cf-mitigated")) return true;
  const head = html.slice(0, 4000).toLowerCase();
  return (
    head.includes("just a moment") ||
    head.includes("cf-browser-verification") ||
    head.includes("attention required") ||
    head.includes("enable javascript and cookies") ||
    head.includes("vérifiez que vous êtes humain") ||
    head.includes("verify you are human")
  );
}
