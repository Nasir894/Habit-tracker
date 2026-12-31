import { removeMember } from "@/server/groups";
import { bearer, respond } from "@/server/http";

export function DELETE(request: Request, { params }: RouteContext<"/api/groups/me/members/[id]">) {
  return respond(async () => removeMember(bearer(request), (await params).id));
}
