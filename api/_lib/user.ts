import { adminAuth } from "./admin.js";
import { HttpError } from "./http.js";

export async function requireUser(authorization: string | undefined): Promise<{ uid: string }> {
  const header = Array.isArray(authorization) ? authorization[0] : authorization;
  if (!header?.startsWith("Bearer ")) throw new HttpError(401, "Connexion requise.");
  const token = header.slice("Bearer ".length).trim();
  if (!token) throw new HttpError(401, "Connexion requise.");
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    return { uid: decoded.uid };
  } catch (error) {
    if (error instanceof HttpError) throw error;
    console.error("Jeton Firebase refusé", error);
    throw new HttpError(401, "Session expirée. Reconnectez-vous.");
  }
}
