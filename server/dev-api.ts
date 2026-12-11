import type { IncomingMessage, ServerResponse } from "node:http";
import { extractAction, importUrlAction, reviewShoppingAction, suggestAction } from "../api/_lib/actions.js";
import { healthReport } from "../api/_lib/health.js";
import { runAction } from "../api/_lib/http.js";

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return {};
  }
}

export async function handleDevApi(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? "/", "http://localhost");
  const authorization = req.headers.authorization;
  if (req.method === "GET" && url.pathname === "/api/health") {
    res.statusCode = 200;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(healthReport()));
    return;
  }
  if (req.method !== "POST") {
    res.statusCode = 405;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ error: "Méthode refusée." }));
    return;
  }
  const body = await readBody(req);
  const action =
    url.pathname === "/api/extract"
      ? () => extractAction(authorization, body)
      : url.pathname === "/api/suggest"
        ? () => suggestAction(authorization, body)
        : url.pathname === "/api/import-url"
          ? () => importUrlAction(authorization, body)
          : url.pathname === "/api/review-shopping"
            ? () => reviewShoppingAction(authorization, body)
            : null;
  if (!action) {
    res.statusCode = 404;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ error: "Route inconnue." }));
    return;
  }
  const result = await runAction(action);
  res.statusCode = result.status;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(result.body));
}
