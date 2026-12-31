import type { DayTotals, GroupView } from "./groups";
import type { Membership } from "./types";

export class GroupError extends Error {
  constructor(
    message: string,
    /** "gone" means this person was removed, or the group no longer exists. */
    readonly kind: "gone" | "other" = "other",
  ) {
    super(message);
  }
}

type Joined = { token: string; memberId: string; group: string };
const remember = ({ token, memberId, group }: Joined, name: string): Membership => ({ token, memberId, group, name });

/** The calls to the server that keeps the groups. `base` is where its group routes are. */
export function createGroupsApi(base: string) {
  async function call<T>(method: string, path: string, options: { token?: string; body?: unknown } = {}): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${base}${path}`, {
        method,
        headers: {
          ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
          ...(options.body ? { "Content-Type": "application/json" } : {}),
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
      });
    } catch {
      throw new GroupError("Could not reach the group. Check your connection.");
    }
    if (response.status === 204) return undefined as T;
    const result = await response.json().catch(() => null);
    if (!response.ok || result === null) {
      throw new GroupError(result?.error ?? "Something went wrong. Try again.", response.status === 401 ? "gone" : "other");
    }
    return result as T;
  }

  return {
    create: async (group: string, name: string) => remember(await call<Joined>("POST", "", { body: { group, name } }), name),
    join: async (code: string, name: string) => remember(await call<Joined>("POST", "/join", { body: { code, name } }), name),
    read: (token: string) => call<GroupView>("GET", "/me", { token }),
    save: (token: string, days: DayTotals[]) => call<void>("PUT", "/me", { token, body: { days } }),
    leave: (token: string) => call<void>("DELETE", "/me", { token }),
    remove: (token: string, memberId: string) => call<void>("DELETE", `/me/members/${encodeURIComponent(memberId)}`, { token }),
  };
}
