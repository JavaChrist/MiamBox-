import type { VercelRequest, VercelResponse } from "@vercel/node";
import { extractAction } from "./_lib/actions.js";
import { runAction } from "./_lib/http.js";

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Méthode refusée." });
    return;
  }
  const result = await runAction(() => extractAction(req.headers.authorization, req.body));
  res.status(result.status).json(result.body);
}
