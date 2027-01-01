import { expect, test } from "vitest";
import { layWall, toLens, toWall, WALL } from "@/scene/lens";
test("the lens never folds the wall, and text finds the place of its brick", () => {
  for (const long of [1, 2]) for (let x = -1.6; x <= 1.6; x += 0.05) for (let y = -1.5; y <= 1.5; y += 0.05) {
    const h = 1e-4, [u, v] = toWall(x, y, long), [ux, vx] = toWall(x + h, y, long), [uy, vy] = toWall(x, y + h, long);
    expect((ux - u) * (vy - v) - (uy - u) * (vx - v)).toBeGreaterThan(0);
    if (Math.hypot(x, y) < 1.05) { const [a, b] = toLens(u, v, long); expect(Math.hypot(a - x, b - y)).toBeLessThan(0.002); }
  }
});
test("the open brick is a rectangle of the size in the plan", () => {
  for (const t of [0, 0.2, 0.4, 0.5]) { expect(toLens(0.5, t, 1)[0]).toBeCloseTo(0.55, 2); expect(toLens(t, 0.5, 1)[1]).toBeCloseTo(0.55, 2); }
  expect(0.55 * 2 * WALL.lensX).toBeCloseTo(0.66, 2);
});
test("every review is on the wall, and none is next to itself", () => {
  for (const n of [5, 8, 12, 13, 14, 20, 31, 60]) {
    const w = layWall(n); expect(new Set(w.places.filter((x) => x >= 0)).size).toBe(n);
    for (let r = -3; r <= 3; r++) for (let c = -30; c <= 30; c++) { const i = w.at(c, r); if (i < 0) continue; for (const [dc, dr] of [[1, 0], [0, 1], [-1, 1], [1, 1]]) expect(w.at(c + dc, r + dr)).not.toBe(i); }
    for (let x = -4; x < 4; x += 0.37) { const m = w.nearest(x, x * 1.3); expect(w.at(...w.brick(...m))).toBeGreaterThanOrEqual(0); }
  }
});
