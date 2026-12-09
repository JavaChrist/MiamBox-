import { adminAuth } from "./admin";
import { HttpError } from "./http";

export async function requireUser(authorization: string | undefined): Promise<{ uid: string }> {
  if (!authorization?.startsWith("Bearer ")) throw new HttpError(401, "Connexion requise.");
  const token = authorization.slice("Bearer ".length).trim();
  if (!token) throw new HttpError(401, "Connexion requise.");
  try {
    const decoded = await adminAuth().verifyIdToken(token);
    return { uid: decoded.uid };
  } catch {
    throw new HttpError(401, "Session expirée. Reconnectez-vous.");
  }
}
