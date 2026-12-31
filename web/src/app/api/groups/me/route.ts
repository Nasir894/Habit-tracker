import { daysSchema } from "@/core/group-schema";
import { leaveGroup, readGroup, saveDays } from "@/server/groups";
import { bearer, readBody, respond } from "@/server/http";
import { limit } from "@/server/limit";

export function GET(request: Request) {
  return respond(async () => {
    limit(request, "use", 120, 1);
    return readGroup(bearer(request));
  });
}

export function PUT(request: Request) {
  return respond(async () => {
    limit(request, "use", 120, 1);
    return saveDays(bearer(request), (await readBody(request, daysSchema)).days);
  });
}

export function DELETE(request: Request) {
  return respond(async () => {
    limit(request, "use", 120, 1);
    return leaveGroup(bearer(request));
  });
}
