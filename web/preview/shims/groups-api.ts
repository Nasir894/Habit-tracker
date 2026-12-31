import type { GroupView } from "@/core/groups";
import { dayOf } from "@/core/dates";
import type { Membership } from "@/core/types";
import { SAMPLE_GROUP, sampleGroup } from "../sample";

/** The preview cannot reach a server, so it has one made-up group that only lives until the page is closed. */
export class GroupError extends Error {
  constructor(
    message: string,
    readonly kind: "gone" | "other" = "other",
  ) {
    super(message);
  }
}

let group: GroupView | null = null;

function sample(token: string): GroupView {
  if (token !== SAMPLE_GROUP.token) throw new GroupError("You are no longer in this group.", "gone");
  return (group ??= sampleGroup(dayOf(new Date(), 3)));
}

const offline = async (): Promise<Membership> => {
  throw new GroupError("Real groups need the app to be online. This preview only shows a sample one.");
};

export const groupsApi = {
  create: offline,
  join: offline,
  read: async (token: string) => sample(token),
  save: async () => {},
  leave: async () => {},
  remove: async (token: string, memberId: string) => {
    const view = sample(token);
    group = { ...view, members: view.members.filter((m) => m.id !== memberId) };
  },
};

export function inviteLink(code: string): string {
  return `https://your-app.example/groups?join=${code}`;
}
