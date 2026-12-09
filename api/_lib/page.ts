import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { extractJsonLd, looksLikeBlockedPage } from "../../src/lib/jsonld.js";
import { HttpError } from "./http.js";

export { extractJsonLd };

const BROWSER_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "accept-language": "fr-FR,fr;q=0.9,en;q=0.8",
};

function isPrivate(ip: string): boolean {
  const mapped = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  const lower = mapped.toLowerCase();
  if (lower === "::1" || lower === "::") return true;
  if (lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80")) return true;
  if (mapped.includes(":")) return false;
  const parts = mapped.split(".").map(Number);
  if (parts.length !== 4 || parts.some((part) => Number.isNaN(part))) return true;
  const [a, b] = parts;
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b !== undefined && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b !== undefined && b >= 64 && b <= 127) return true;
  return false;
}

export function parsePublicUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new HttpError(400, "Adresse invalide.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new HttpError(400, "Seules les adresses http et https sont acceptées.");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host === "metadata.google.internal") {
    throw new HttpError(400, "Cette adresse n'est pas accessible.");
  }
  if (isIP(host) && isPrivate(host)) throw new HttpError(400, "Cette adresse n'est pas accessible.");
  return url;
}

async function assertPublic(url: URL): Promise<void> {
  if (isIP(url.hostname)) return;
  let records: { address: string }[];
  try {
    records = await lookup(url.hostname, { all: true, verbatim: true });
  } catch (error) {
    console.error("Résolution DNS impossible", url.hostname, error);
    throw new HttpError(422, "Le nom de domaine n'a pas pu être résolu.");
  }
  if (!records.length || records.some((record) => isPrivate(record.address))) {
    throw new HttpError(400, "Cette adresse n'est pas accessible.");
  }
}

export async function fetchPublicPage(raw: string): Promise<string> {
  let current = parsePublicUrl(raw);
  for (let hop = 0; hop < 5; hop += 1) {
    await assertPublic(current);
    let response: Response;
    try {
      response = await fetch(current, {
        redirect: "manual",
        headers: BROWSER_HEADERS,
        signal: AbortSignal.timeout(8000),
      });
    } catch (error) {
      console.error("Lecture de page échouée", current.hostname, error);
      const name = error instanceof Error ? error.name : "";
      if (name === "TimeoutError" || name === "AbortError") throw new HttpError(504, "Délai dépassé.");
      throw new HttpError(502, "La page n'a pas pu être lue.");
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new HttpError(422, "La page a renvoyé une redirection vide.");
      current = parsePublicUrl(new URL(location, current).toString());
      continue;
    }
    if (response.status === 401 || response.status === 403 || response.status === 429 || response.status === 503) {
      console.error("Le site a refusé la lecture", current.hostname, response.status);
      throw new HttpError(422, "Le site a refusé la lecture de la page.");
    }
    if (!response.ok) {
      console.error("Page illisible", current.hostname, response.status);
      throw new HttpError(422, "La page n'a pas pu être lue.");
    }
    const text = await response.text();
    if (text.length > 1_500_000) throw new HttpError(422, "La page est trop volumineuse.");
    if (looksLikeBlockedPage(text, response.headers)) {
      console.error("Page interstitielle", current.hostname, response.headers.get("cf-mitigated"));
      throw new HttpError(422, "Le site a refusé la lecture de la page.");
    }
    return text;
  }
  throw new HttpError(422, "Trop de redirections.");
}

export function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 15000);
}
