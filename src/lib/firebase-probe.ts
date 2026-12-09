import { interpretPasswordProbe } from "./auth-errors";

export function identityToolkitBase(emulators: boolean): string {
  return emulators ? "http://127.0.0.1:9099/identitytoolkit.googleapis.com" : "https://identitytoolkit.googleapis.com";
}

interface IdentityErrorBody {
  error?: { message?: string };
  authorizedDomains?: string[];
}

async function readJson(response: Response): Promise<IdentityErrorBody> {
  return (await response.json().catch(() => ({}))) as IdentityErrorBody;
}

export async function fetchAuthorizedDomains(apiKey: string, emulators = false): Promise<string[]> {
  const response = await fetch(`${identityToolkitBase(emulators)}/v1/projects?key=${encodeURIComponent(apiKey)}`);
  const body = await readJson(response);
  if (!response.ok) throw new Error(body.error?.message || `HTTP ${response.status}`);
  return Array.isArray(body.authorizedDomains) ? body.authorizedDomains : [];
}

/** 404 : le bucket n'a pas été créé. 401 ou 403 : Storage existe, les règles limitent la liste. */
export async function probeStorageBucket(bucket: string): Promise<string> {
  const response = await fetch(`https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket)}/o?maxResults=1`);
  if (response.status === 404) return "Firebase Storage n'est pas activé. Console → Storage → Get Started.";
  if (response.ok || response.status === 401 || response.status === 403) return "activé";
  return `HTTP ${response.status}`;
}

/** Un identifiant fictif : la réponse dit si le fournisseur est activé, sans créer de session. */
export async function probeEmailPassword(apiKey: string, emulators = false): Promise<string> {
  const response = await fetch(`${identityToolkitBase(emulators)}/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "diagnostic-miambox@example.com", password: "diagnostic-only", returnSecureToken: false }),
  });
  const body = await readJson(response);
  return interpretPasswordProbe(body.error?.message ?? (response.ok ? "activée" : `HTTP ${response.status}`));
}
