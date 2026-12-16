import { expect, test } from "bun:test";
// The command line's logo lives in the MIT setup package, which can't import packages/ui: it keeps a copy.
import { LOGO_MARK } from "../../setup/src/term";

test("the command line's logo is LazyAgents' mark on a 12×12 grid: a tile, the face, its eyes and the z's", () => {
  expect(LOGO_MARK).toHaveLength(12);
  for (const row of LOGO_MARK) expect(row).toMatch(/^[.ihez]{12}$/);
  const all = LOGO_MARK.join("");
  for (const part of ["i", "h", "e", "z"]) expect(all).toContain(part);
});
