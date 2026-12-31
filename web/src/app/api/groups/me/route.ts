import { daysSchema } from "@/core/group-schema";
import { leaveGroup, readGroup, saveDays } from "@/server/groups";
import { bearer, readBody, respond } from "@/server/http";

export function GET(request: Request) {
  return respond(() => readGroup(bearer(request)));
}

export function PUT(request: Request) {
  return respond(async () => saveDays(bearer(request), (await readBody(request, daysSchema)).days));
}

export function DELETE(request: Request) {
  return respond(() => leaveGroup(bearer(request)));
}
