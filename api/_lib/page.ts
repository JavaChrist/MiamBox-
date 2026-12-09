import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { HttpError } from "./http";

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
  } catch {
    throw new HttpError(422, "Le nom de domaine n'a pas pu être résolu.");
  }
  if (!records.length || records.some((record) => isPrivate(record.address))) {
    throw new HttpError(400, "Cette adresse n'est pas accessible.");
  }
}

export async function fetchPublicPage(raw: string): Promise<string> {
  let current = parsePublicUrl(raw);
  for (let hop = 0; hop < 3; hop += 1) {
    await assertPublic(current);
    const response = await fetch(current, {
      redirect: "manual",
      headers: { "user-agent": "MiamBox/1.0 (import de recette)", accept: "text/html,application/xhtml+xml" },
      signal: AbortSignal.timeout(12000),
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new HttpError(422, "La page a renvoyé une redirection vide.");
      current = parsePublicUrl(new URL(location, current).toString());
      continue;
    }
    if (!response.ok) throw new HttpError(422, "La page n'a pas pu être lue.");
    const text = await response.text();
    if (text.length > 1_500_000) throw new HttpError(422, "La page est trop volumineuse.");
    return text;
  }
  throw new HttpError(422, "Trop de redirections.");
}

export function extractJsonLd(html: string): unknown[] {
  const found: unknown[] = [];
  for (const match of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    try {
      found.push(JSON.parse(raw) as unknown);
    } catch {
      /* bloc illisible */
    }
  }
  return found;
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
