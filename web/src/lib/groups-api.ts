import { createGroupsApi } from "@/core/groups-api";

export { GroupError } from "@/core/groups-api";

export const groupsApi = createGroupsApi("/api/groups");

export function inviteLink(code: string): string {
  return `${window.location.origin}/groups?join=${code}`;
}
