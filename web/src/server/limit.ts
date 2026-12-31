import { ApiError } from "./http";

const hits = new Map<string, { count: number; until: number }>();

/** Keeps one visitor from filling the database. Counted in memory, which is enough while one server runs the app. */
export function limit(request: Request, action: string, max: number, minutes: number): void {
  const { headers } = request;
  // The first is set by the host's own front door. The second can be made up by the visitor.
  const visitor = headers.get("cf-connecting-ip") ?? headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  const key = `${action} ${visitor}`;
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [old, hit] of hits) if (hit.until <= now) hits.delete(old);
  }
  const hit = hits.get(key);
  if (!hit || hit.until <= now) {
    hits.set(key, { count: 1, until: now + minutes * 60_000 });
    return;
  }
  hit.count++;
  if (hit.count > max) throw new ApiError(429, "Too many tries. Wait a while, then try again.");
}
