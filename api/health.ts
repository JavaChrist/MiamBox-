import type { VercelRequest, VercelResponse } from "@vercel/node";
import { healthReport } from "./_lib/health.js";

export default function handler(_req: VercelRequest, res: VercelResponse): void {
  res.status(200).json(healthReport());
}
