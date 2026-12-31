import { joinSchema } from "@/core/group-schema";
import { joinGroup } from "@/server/groups";
import { readBody, respond } from "@/server/http";
import { limit } from "@/server/limit";

export function POST(request: Request) {
  return respond(async () => {
    limit(request, "join", 30, 60);
    return joinGroup(await readBody(request, joinSchema));
  });
}
