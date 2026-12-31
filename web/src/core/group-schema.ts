import { z } from "zod";
import { isISODate } from "./dates";
import { SHARED_DAYS } from "./groups";

/** What the server accepts. The forms use the same limits. */
export const NAME_LENGTH = 40;

const name = (empty: string) =>
  z.string().trim().min(1, empty).max(NAME_LENGTH, `Use ${NAME_LENGTH} letters or fewer.`);
const minutes = z.number().int().min(0).max(1440);

/** People type codes with spaces, dashes and small letters. */
const code = z.string().max(40).transform((value) => value.toUpperCase().replace(/[^A-Z0-9]/g, ""));

export const createSchema = z.object({ group: name("Give the group a name."), name: name("Enter your name.") });
export const joinSchema = z.object({ code, name: name("Enter your name.") });
export const daysSchema = z.object({
  days: z
    .array(
      z.object({
        date: z.string().refine(isISODate),
        planned: minutes,
        kept: minutes,
        focus: minutes,
        habits: z.number().int().min(0).max(100).nullable(),
      }),
    )
    .min(1)
    .max(SHARED_DAYS)
    .refine((days) => new Set(days.map((d) => d.date)).size === days.length),
});
