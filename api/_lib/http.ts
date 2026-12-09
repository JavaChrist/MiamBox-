export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function jsonResult(status: number, body: unknown): { status: number; body: unknown } {
  return { status, body };
}

export async function runAction(action: () => Promise<unknown>): Promise<{ status: number; body: unknown }> {
  try {
    return jsonResult(200, await action());
  } catch (error) {
    if (error instanceof HttpError) return jsonResult(error.status, { error: error.message });
    console.error(error);
    return jsonResult(500, { error: "Erreur interne." });
  }
}
