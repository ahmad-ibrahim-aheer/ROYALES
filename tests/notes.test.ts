import { expect, test } from "vitest";
import { shopNotes } from "../src/lib/notes";
import { defaults } from "../src/lib/settings";
test("the shop's own notes fill the wall, and never look like reviews", () => {
  for (const tailors of ["", "Master Rafiq"]) { const notes = shopNotes({ ...defaults, tailors }); expect(notes.length).toBeGreaterThanOrEqual(5); expect(notes.every((n) => n.rating === 0 && n.product === "From Royale" && n.href!.startsWith("/"))).toBe(true); expect(notes.some((n) => n.name === "Stitched for you")).toBe(!!tailors); }
});
