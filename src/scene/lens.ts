/** Change these values to tune the review wall. W is the width of the wall, at most maxWidth. */
export const WALL = {
  /** Half the width and height of the lens, as a part of W. */
  lensX: 0.6, lensY: 0.415,
  /** The wall stops growing here, so the open review is at most about 440 px wide. On wider screens the lens gets longer instead. */
  maxWidth: 676, longestLens: 2,
  /** Size of the lens in the fastest drag, and the speed in bricks a second that reaches it. A lower speed makes it squeeze sooner. */
  minSqueeze: 0.65, squeezeAt: 4.5,
  /** Seconds the lens takes to shrink and to grow back. */
  shrink: 0.09, grow: 0.2,
  /** How fast the nearest review glides to the middle, and how far a quick swipe runs on, in seconds of its speed. */
  snap: 10.5, glide: 0.16,
  /** Gap between bricks and roundness of their corners, as a part of W. */
  gap: 0.015, corner: 0.045,
  /** Movement in px that still counts as a tap. The height of the wall is set on .wall in globals.css. */
  tap: 8,
};
/* How far from the middle of the lens (D, 1 is its edge) a point of the wall (G, in bricks) is seen. M is the slope there, so that the curve is smooth. */
const D = [0, 0.55, 1, 1.1, 1.2, 2], G = [0, 0.5, 1.5, 2.7, 5, 34], M = [0.5 / 0.55, 0.5 / 0.55, 4, 17, 27, 38];
const last = D.length - 1, n = (x: number) => x.toFixed(5);
export function reach(d: number) {
  if (d >= D[last]) return G[last] + (d - D[last]) * M[last];
  let i = 0; while (d > D[i + 1]) i++;
  const h = D[i + 1] - D[i], t = (d - D[i]) / h, s = 1 - t;
  return (1 + 2 * t) * s * s * G[i] + t * s * s * h * M[i] + t * t * (3 - 2 * t) * G[i + 1] - t * t * s * h * M[i + 1];
}
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** From a place on the screen (in lens sizes from its middle) to the wall. Inside, both directions are stretched on their own, so that bricks have straight sides. Towards the edge the distance from the middle takes over, which bends them around the oval. */
export function toWall(x: number, y: number, long: number): [number, number] {
  const e = Math.hypot(x, y), s = smooth(0.86, 1.06, e), k = e < 1e-5 ? M[0] : reach(e) / e, one = (q: number) => Math.sign(q) * reach(Math.abs(q)) * (1 - s) + q * k * s;
  return [one(x) * long, one(y)];
}
/** The way back, found in a few steps from a first guess. */
export function toLens(u: number, v: number, long: number): [number, number] {
  const a = u / long, far = Math.hypot(a, v); if (far < 1e-6) return [0, 0];
  let low = 0, high = 4; for (let i = 0; i < 14; i++) { const mid = (low + high) / 2; if (reach(mid) < far) low = mid; else high = mid; }
  let x = (a / far) * low, y = (v / far) * low;
  for (let i = 0; i < 12; i++) {
    const h = 1e-4, [p, q] = toWall(x, y, 1), dp = a - p, dq = v - q; if (Math.abs(dp) + Math.abs(dq) < 1e-4) break;
    const [px, qx] = toWall(x + h, y, 1), [py, qy] = toWall(x, y + h, 1), A = (px - p) / h, B = (py - p) / h, C = (qx - q) / h, E = (qy - q) / h, det = A * E - B * C || 1e-6;
    const mx = (dp * E - dq * B) / det, my = (dq * A - dp * C) / det, cut = Math.min(1, 0.12 / Math.max(1e-9, Math.hypot(mx, my))); x += mx * cut; y += my * cut;
  }
  return [x, y];
}
/** The same curve for the graphics card. */
export const LENS_GLSL = `float reach(float d){ ${D.slice(0, -1).map((a, i) => { const h = D[i + 1] - a; return `if(d<${n(D[i + 1])}){ float t=(d-${n(a)})/${n(h)}, s=1.-t; return (1.+2.*t)*s*s*${n(G[i])}+t*s*s*${n(h * M[i])}+t*t*(3.-2.*t)*${n(G[i + 1])}-t*t*s*${n(h * M[i + 1])}; }`; }).join(" ")} return ${n(G[last])}+(d-${n(D[last])})*${n(M[last])}; }
vec2 toWall(vec2 q, float wide){ float e=length(q); return mix(sign(q)*vec2(reach(abs(q.x)),reach(abs(q.y))), q*(e<1e-5?${n(M[0])}:reach(e)/e), smoothstep(.86,1.06,e))*vec2(wide,1.); }`;

export const mod = (a: number, b: number) => ((a % b) + b) % b;
/** Which review is on which brick. The pattern repeats after `size` bricks sideways and 2 x `size` rows, so the wall has no end.
 * Few reviews are spread over 12 places, and the places between them stay plain glass. */
export function layWall(count: number) {
  const size = Math.max(12, count), places: number[] = Array(size).fill(-1); for (let i = 0; i < count; i++) places[Math.floor((i * size) / count)] = i;
  const apart = (k: number, side: number) => [1, 2].every((r) => { for (let c = -side; c <= side; c++) if (mod(c + r * k, size) === 0) return false; return true; });
  let step = 0; for (const side of [3, 2, 1, 0]) { for (let j = 0; j < size && !step; j++) { const k = mod(Math.round(size * 0.38) + j, size); if (apart(k, side)) step = k; } if (step) break; }
  const at = (c: number, r: number) => places[mod(c + r * step, size)], middle = (c: number, r: number): [number, number] => [c + mod(r, 2) / 2, r];
  /** The brick with a review nearest to a point, leaving out the one at `but`. */
  const nearest = (x: number, y: number, but?: [number, number]) => {
    let best: [number, number] = [0, 0], least = Infinity;
    for (let r = Math.round(y) - 3; r <= Math.round(y) + 3; r++) for (let c = Math.round(x) - 7; c <= Math.round(x) + 7; c++) { const m = middle(c, r), far = Math.hypot(m[0] - x, m[1] - y); if (at(c, r) >= 0 && far < least && !(but && m[0] === but[0] && m[1] === but[1])) { least = far; best = m; } }
    return best;
  };
  const brick = (x: number, y: number): [number, number] => { const r = Math.round(y); return [Math.round(x - mod(r, 2) / 2), r]; };
  return { size, step, places, at, middle, nearest, brick };
}
