import { createGroupsApi } from "@core/groups-api";

/** The web app, which also keeps the groups. */
const SITE = "https://habit-tracker-2027-sug3.onrender.com";

export { GroupError } from "@core/groups-api";
export const groupsApi = createGroupsApi(`${SITE}/api/groups`);

export function inviteLink(code: string): string {
  return `${SITE}/groups?join=${code}`;
}

/** Takes a typed code or a whole pasted invite link. */
export function readCode(text: string): string {
  const fromLink = /[?&]join=([^&\s]+)/.exec(text)?.[1];
  return (fromLink ?? text).toUpperCase().replace(/[^A-Z0-9]/g, "");
}
