import { createSchema } from "@/core/group-schema";
import { createGroup } from "@/server/groups";
import { readBody, respond } from "@/server/http";
import { limit } from "@/server/limit";

export function POST(request: Request) {
  return respond(async () => {
    limit(request, "create", 10, 60);
    return createGroup(await readBody(request, createSchema));
  });
}
