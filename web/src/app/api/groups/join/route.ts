import { joinSchema } from "@/core/group-schema";
import { joinGroup } from "@/server/groups";
import { readBody, respond } from "@/server/http";

export function POST(request: Request) {
  return respond(async () => joinGroup(await readBody(request, joinSchema)));
}
