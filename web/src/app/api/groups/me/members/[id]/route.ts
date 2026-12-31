import { removeMember } from "@/server/groups";
import { bearer, respond } from "@/server/http";
import { limit } from "@/server/limit";

export function DELETE(request: Request, { params }: RouteContext<"/api/groups/me/members/[id]">) {
  return respond(async () => {
    limit(request, "use", 120, 1);
    return removeMember(bearer(request), (await params).id);
  });
}
