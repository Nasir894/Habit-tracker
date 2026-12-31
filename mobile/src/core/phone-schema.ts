import { z } from "zod";
import { emptyPhone, type PhoneData } from "./phone";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const weekday = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]);
const minutes = z.record(z.string(), z.number().min(0));

const when = z.discriminatedUnion("type", [
  z.object({ type: z.literal("always") }),
  z.object({ type: z.literal("limit"), minutes: z.number().int().min(1).max(1440) }),
  z.object({ type: z.literal("hours"), start: clock, end: clock, days: z.array(weekday) }),
  z.object({ type: z.literal("blocks"), ids: z.array(z.string()) }),
  z.object({ type: z.literal("until"), at: z.number() }),
]);

const link = z.discriminatedUnion("from", [
  z.object({ from: z.literal("all"), since: day }),
  z.object({ from: z.literal("apps"), apps: z.array(z.string()), since: day }),
  z.object({ from: z.literal("feeds"), since: day }),
]);

const phoneSchema: z.ZodType<PhoneData> = z.object({
  rules: z.array(
    z.object({ id: z.string(), on: z.boolean(), target: z.enum(["apps", "feeds", "phone"]), items: z.array(z.string()), when, strict: z.boolean() }),
  ),
  allowed: z.array(z.string()).nullable(),
  links: z.record(z.string(), link),
  usage: z.record(day, z.object({ minutes: z.number(), unlocks: z.number(), apps: minutes, feeds: minutes.nullable() })),
  focusBlocks: z.boolean(),
  appearance: z.enum(["system", "light", "dark"]),
});

/** Fields added later start with their default. */
export function readPhone(saved: unknown): PhoneData {
  return phoneSchema.parse({ ...emptyPhone(), ...(saved as object) });
}
