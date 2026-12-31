import type { z } from "zod";

/** An error whose message is meant for the person using the app. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const HEADERS = { "Cache-Control": "no-store" };

export async function respond(work: () => Promise<unknown>): Promise<Response> {
  try {
    const result = await work();
    return result === undefined
      ? new Response(null, { status: 204, headers: HEADERS })
      : Response.json(result, { headers: HEADERS });
  } catch (error) {
    if (error instanceof ApiError) {
      return Response.json({ error: error.message }, { status: error.status, headers: HEADERS });
    }
    console.error(error);
    return Response.json({ error: "Something went wrong. Try again." }, { status: 500, headers: HEADERS });
  }
}

export async function readBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  const text = await request.text();
  if (text.length > 20_000) throw new ApiError(413, "That is too much to send at once.");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ApiError(400, "That request could not be read.");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0].message);
  return parsed.data;
}

/** The secret a member got when they joined. It stands in for a login. */
export function bearer(request: Request): string {
  return request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1] ?? "";
}
