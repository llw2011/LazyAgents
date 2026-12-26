import { z } from "zod";

/**
 * The tools' field schemas, with nothing but zod under them: the area files read them at load time, and a module that
 * imports only zod is always loaded before them, whatever order a bundle puts the rest in.
 */

/*
 * Fields checked as strictly as zod's own limits, by refinements `tools/list` doesn't print: every bound and uuid
 * pattern would cost characters of its size budget (mcp.test.ts).
 */
/** Text of `min` to `max` characters. */
export const text = (max: number, min = 0) =>
  z.string().refine((v) => v.length >= min && v.length <= max, `Between ${min} and ${max} characters`);
/** A name: trimmed, 1 to `max` characters. */
export const named = (max: number) =>
  z
    .string()
    .trim()
    .refine((v) => v.length >= 1 && v.length <= max, `Between 1 and ${max} characters`);
/** A whole number from `min` to `max`. */
export const int = (min: number, max: number) =>
  z.number().refine((v) => Number.isInteger(v) && v >= min && v <= max, `A whole number from ${min} to ${max}`);
/** A number from `min` to `max`. */
export const num = (min: number, max = Number.MAX_SAFE_INTEGER) =>
  z.number().refine((v) => v >= min && v <= max, `From ${min} to ${max}`);
/** At most `max` items. */
export const list = <T extends z.ZodType>(item: T, max: number) =>
  z.array(item).refine((v) => v.length <= max, `At most ${max} items`);
/** In the case the database writes one: an id is also compared as text, where capitals would be another id. */
export const ID = z
  .string()
  .toLowerCase()
  .refine((v) => z.uuid().safeParse(v).success, "Not an id");
export const IDS = list(ID, 200);
/** The same key on the same connection acts once within 7 days (`once`, `madeWith`). */
export const KEY = text(64, 1).optional();
/** Results per page; 25 when left out. */
export const LIMIT = int(1, 50).optional();
export const CURSOR = text(200).optional().describe("next_cursor of the previous page");
export const AGENT_REF = text(64, 1).describe("Agent id or handle");

/** Two names are the same one, whatever their case and outer spaces. */
export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
