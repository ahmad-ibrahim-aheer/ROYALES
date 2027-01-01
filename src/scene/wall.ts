import type { Review } from "@/lib/reviews";
import { layWall, LENS_GLSL, mod, toLens, toWall, WALL } from "./lens";

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uRes, uLens, uOff, uTilt, uBrick; uniform float uWide, uPx, uDark, uStep; uniform sampler2D uPlaces; out vec4 dot_;
${LENS_GLSL}
float hash(vec2 p){ vec3 a=fract(vec3(p.xyx)*.1031); a+=dot(a,a.yzx+33.33); return fract((a.x+a.y)*a.z); }
const vec3 GOLD=vec3(.878,.675,.231), NAVY=vec3(.11,.2,.34), PEACH=vec3(.933,.714,.549);
void main(){
  vec2 px=vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y), q=(px-uRes*.5)/uLens; float e=length(q), line=fwidth(e);
  float bend=(e-1.)/.03; q*=1.-.01*exp(-bend*bend); // the thick edge of the glass
  vec2 w=toWall(q,uWide), dx=dFdx(w)*uBrick, dy=dFdy(w)*uBrick, p=w+uOff;
  float row=floor(p.y+.5), odd=mod(row,2.)*.5, col=floor(p.x-odd+.5), size=float(textureSize(uPlaces,0).x); vec2 at=vec2(p.x-odd-col, p.y-row)*uBrick, id=vec2(mod(col,size), mod(row,2.*size));
  // the brick: a rounded rectangle, with the same gap all around it
  float one=min(length(vec2(dx.x,dy.x))/uBrick.x, .5), two=length(vec2(dx.y,dy.y))/uBrick.y, fine=1.-smoothstep(.22,.6,max(one,two)), r=${WALL.corner};
  vec2 a=abs(at)-(uBrick*.5-${(WALL.gap / 2).toFixed(4)}-r), side=sign(at); float sd=length(max(a,0.))+min(max(a.x,a.y),0.)-r;
  vec2 n=a.x>0.&&a.y>0.?normalize(a)*side:a.x>a.y?vec2(side.x,0.):vec2(0.,side.y); float aa=max(length(vec2(dot(dx,n),dot(dy,n))),1e-5);
  sd+=min(aa*uPx*.55,.05)*smoothstep(.96,1.12,e);
  float body=mix(.72, clamp(.5-sd/aa,0.,1.), fine);
  // glass: clear in the middle, tinted where the lens bends it
  float h=hash(id), h2=hash(id+7.3), rim=smoothstep(.74,1.03,e), out_=max(e-1.,0.);
  vec3 base=mix(vec3(.992,.992,.984), vec3(.098,.11,.137), uDark), shade=mix(vec3(.70,.655,.58), vec3(.235,.285,.38), uDark), c=mix(base, shade, rim*(.62+.38*h2));
  vec4 cloth=texelFetch(uPlaces, ivec2(int(mod(col+row*uStep,size)),0),0); c=mix(c, cloth.rgb*mix(1.,.8,uDark), cloth.a*.86);
  if(h<.125){ vec3 accent=h2<.5?GOLD:h2<.78?NAVY*mix(1.15,1.7,uDark):PEACH; c=mix(c, accent, smoothstep(.8,1.02,e)*mix(.95,.5,smoothstep(1.1,1.5,e))); }
  // light from above, which slides a little while the wall moves
  vec2 light=normalize(vec2(uTilt.x*.9, -1.+uTilt.y*.5)); float lit=dot(n,light);
  float edge=smoothstep(-.014,-.006,sd)*(1.-smoothstep(-.004,0.,sd)), deep=smoothstep(-.05,0.,sd); c+=edge*max(lit,0.)*mix(.25,.34,uDark)*fine; c*=1.-deep*max(-lit,0.)*mix(.13,.3,uDark)*fine; c=mix(c, mix(vec3(.80,.84,.88), vec3(.3,.36,.46), uDark), smoothstep(-.02,0.,sd)*.22*fine);
  float streak=(q.y+q.x*.35+.62-uTilt.x*.25-uTilt.y*.2)/.1; c+=exp(-streak*streak)*.05*step(e,1.)*mix(.4,1.,uDark);
  c*=mix(1., mix(.3,.86,exp(-out_*7.))*(.82+.36*h2), smoothstep(1.,1.03,e));
  vec3 gap=mix(vec3(.043,.04,.043), mix(vec3(.018,.02,.027), vec3(.022,.034,.062), smoothstep(.9,1.4,e)), uDark); c=mix(gap, c, body);
  vec3 ring=1.-smoothstep(vec3(0.), vec3(1.6), abs(vec3(e-1.0025,e-1.,e-.9975))/line/uPx); c+=ring*(.05+.13*max(0.,-q.y+uTilt.x*q.x));
  float y=px.y/uRes.y, seen=smoothstep(0.,.17,y)*(1.-smoothstep(.83,1.,y)); dot_=vec4(clamp(c,0.,1.)*seen, seen);
}`;
/** Plain glass between few reviews looks like pieces of cloth. */
const CLOTH = [[224, 172, 59], [38, 54, 84], [238, 182, 140], [128, 108, 84], [70, 88, 76]];
type Options = { reviews: Review[]; onOpen: (r: Review) => void; onTurn: (r: Review) => void; onReady: () => void; onFail: () => void };

/** A wall of reviews without an end, seen through a lens that stays in the middle. `box` takes the mouse and its .wall-hold, an oval as big as the lens, the fingers. `canvas` shows the glass and `labels` are laid over it. */
export function startWall(box: HTMLElement, canvas: HTMLCanvasElement, labels: HTMLElement[], o: Options) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "low-power" }); if (!gl) throw Error("No WebGL 2");
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), night = matchMedia("(prefers-color-scheme: dark)");
  let reviews = o.reviews, plan = layWall(reviews.length), off: [number, number] = [0, 0], goal: [number, number] | null = null, speed: [number, number] = [0, 0], squeeze = 1, tilt: [number, number] = [0, 0], dark = 0;
  let W = 1, full = 1, tall = 1, long = 1, dpr = 1, sharp = 2, frame = 0, then = 0, seen = false, slow = 0, set: Record<string, WebGLUniformLocation | null> = {}, grip: { id: number; x0: number; y0: number; x: number; y: number; dx: number; dy: number; far: number; moving: boolean; speed: [number, number] } | null = null;

  function build() {
    const make = (type: number, text: string) => { const s = gl!.createShader(type)!; gl!.shaderSource(s, text); gl!.compileShader(s); return s; }, p = gl!.createProgram()!;
    gl!.attachShader(p, make(gl!.VERTEX_SHADER, "#version 300 es\nvoid main(){ gl_Position=vec4(vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.),0.,1.); }")); gl!.attachShader(p, make(gl!.FRAGMENT_SHADER, FRAGMENT)); gl!.linkProgram(p);
    if (!gl!.getProgramParameter(p, gl!.LINK_STATUS) && !gl!.isContextLost()) throw Error(gl!.getProgramInfoLog(p) ?? "The wall did not compile");
    gl!.useProgram(p); gl!.bindVertexArray(gl!.createVertexArray()); set = Object.fromEntries(["uRes", "uLens", "uOff", "uTilt", "uBrick", "uWide", "uPx", "uDark", "uStep"].map((x) => [x, gl!.getUniformLocation(p, x)]));
    gl!.bindTexture(gl!.TEXTURE_2D, gl!.createTexture()); for (const x of [gl!.TEXTURE_MIN_FILTER, gl!.TEXTURE_MAG_FILTER]) gl!.texParameteri(gl!.TEXTURE_2D, x, gl!.NEAREST); fill();
  }
  const fill = () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, plan.size, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(plan.places.flatMap((x, i) => (x < 0 ? [...CLOTH[i % CLOTH.length], 255] : [0, 0, 0, 0]))));
  function measure() {
    full = box.clientWidth; tall = box.clientHeight; W = Math.min(full, WALL.maxWidth); long = Math.min(WALL.longestLens, Math.max(1, (full * 0.95) / (2 * WALL.lensX * W))); dpr = Math.min(devicePixelRatio || 1, sharp);
    const w = Math.round(full * dpr), h = Math.round(tall * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } box.style.setProperty("--w", `${W}`); box.style.setProperty("--oval-w", `${2 * W * WALL.lensX * long}px`); box.style.setProperty("--oval-h", `${2 * W * WALL.lensY}px`); wide.clear(); draw();
  }
  const paint = () => { const s = getComputedStyle(box).colorScheme; dark = s === "dark" || (s !== "light" && night.matches) ? 1 : 0; draw(); };
  /** Screen px for one brick in the middle of the lens. */
  const pitch = (): [number, number] => [W * WALL.lensX * 1.1 * squeeze, W * WALL.lensY * 1.1 * squeeze];
  const screen = (u: number, v: number): [number, number] => { const [x, y] = toLens(u, v, long); return [full / 2 + x * W * WALL.lensX * long * squeeze, tall / 2 + y * W * WALL.lensY * squeeze]; };
  const under = (x: number, y: number): [number, number, number] => { const b = box.getBoundingClientRect(), qx = (x - b.left - full / 2) / (W * WALL.lensX * long * squeeze), qy = (y - b.top - tall / 2) / (W * WALL.lensY * squeeze), [u, v] = toWall(qx, qy, long); return [u + off[0], v + off[1], Math.hypot(qx, qy)]; };

  const used = new Map<string, HTMLElement>(), wide = new Map<HTMLElement, number>();
  function write(el: HTMLElement, r: Review) {
    const [small, open] = el.children as unknown as HTMLElement[], text = (p: HTMLElement, i: number, s: string) => { p.children[i].textContent = s; };
    for (const part of [small, open]) { const stars = part.children[0] as HTMLElement; stars.style.setProperty("--n", `${r.rating}`); stars.style.display = r.rating ? "" : "none"; }
    text(small, 1, r.name); text(open, 1, r.name); text(open, 2, r.text); text(open, 3, r.product); const words = open.children[2] as HTMLElement; words.lang = r.language; words.dir = r.language === "ur" ? "rtl" : "ltr"; wide.delete(el);
  }
  /** Text is never bent. It only moves, grows and fades with its brick. */
  function place() {
    const near: { key: string; r: number; u: number; v: number; far: number }[] = [], [c0, r0] = plan.brick(off[0], off[1]);
    for (let r = r0 - 2; r <= r0 + 2; r++) for (let c = c0 - 3; c <= c0 + 3; c++) { const i = plan.at(c, r); if (i < 0) continue; const m = plan.middle(c, r), u = m[0] - off[0], v = m[1] - off[1], far = Math.hypot(u / long, v); if (far < 1.6) near.push({ key: `${mod(c, plan.size)} ${mod(r, 2 * plan.size)}`, r: i, u, v, far }); }
    near.sort((a, b) => a.far - b.far).splice(labels.length);
    const keys = new Set(near.map((x) => x.key)); for (const [key, el] of used) if (!keys.has(key)) { el.style.visibility = "hidden"; used.delete(key); }
    const free = labels.filter((l) => ![...used.values()].includes(l)), [bx, by] = [W * WALL.lensX * 1.1, W * WALL.lensY * 1.1];
    for (const b of near) {
      let el = used.get(b.key); if (!el) { el = free.pop()!; used.set(b.key, el); write(el, reviews[b.r]); }
      const left = screen(b.u - 0.47, b.v)[0], right = screen(b.u + 0.47, b.v)[0], top = screen(b.u, b.v - 0.47)[1], low = screen(b.u, b.v + 0.47)[1], sx = (right - left) / 0.94 / bx, sy = (low - top) / 0.94 / by;
      const [small, open] = el.children as unknown as HTMLElement[], near1 = 1 - Math.min(1, Math.max(0, (Math.hypot(b.u, b.v) - 0.24) / 0.38)), big = Math.min(1, Math.max(0, (squeeze - 0.74) / 0.18)), shown = near1 * near1 * (3 - 2 * near1) * big;
      let w = wide.get(el); if (!w) { w = small.offsetWidth || 1; wide.set(el, w); }
      // the small text stays on the part of the brick that is on the screen
      const x0 = Math.max(left, 5), x1 = Math.min(right, full - 5), size = Math.min(1, sx * 1.05, sy * 1.25, ((x1 - x0) * 0.94) / w);
      // names that would run over the bent edge of their brick fade out
      let over = 0; if (size > 0.2 && shown < 1) { const mx = (x0 + x1) / 2, my = (top + low) / 2, lx = W * WALL.lensX * long * squeeze, ly = W * WALL.lensY * squeeze; for (const i of [-1, 1]) for (const j of [-1, 1]) { const [u, v] = toWall((mx + (i * w * size) / 2 - full / 2) / lx, (my + j * 0.055 * W * size - tall / 2) / ly, long); over = Math.max(over, Math.abs(u - b.u) - 0.48, Math.abs(v - b.v) - 0.48); } }
      const fits = 1 - Math.min(1, over / 0.06);
      el.style.visibility = size < 0.2 && shown < 0.01 ? "hidden" : "visible";
      small.style.transform = `translate(${(x0 + x1) / 2}px,${(top + low) / 2}px) translate(-50%,-50%) scale(${Math.max(size, 0)})`; small.style.opacity = `${(1 - shown) * fits * Math.min(1, Math.max(0, (size - 0.2) / 0.14))}`;
      open.style.transform = `translate(${(left + right) / 2}px,${(top + low) / 2}px) translate(-50%,-50%) scale(${Math.min(sx, sy)})`; open.style.opacity = `${shown}`;
    }
  }
  function draw() {
    if (!gl || gl.isContextLost()) return;
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(set.uRes, canvas.width, canvas.height); gl.uniform2f(set.uLens, W * WALL.lensX * long * squeeze * dpr, W * WALL.lensY * squeeze * dpr); gl.uniform2f(set.uOff, mod(off[0], plan.size), mod(off[1], 2 * plan.size)); gl.uniform2f(set.uTilt, ...tilt);
    gl.uniform2f(set.uBrick, WALL.lensX * 1.1, WALL.lensY * 1.1); gl.uniform1f(set.uWide, long); gl.uniform1f(set.uPx, dpr); gl.uniform1f(set.uDark, dark); gl.uniform1f(set.uStep, plan.step); gl.drawArrays(gl.TRIANGLES, 0, 3); place();
  }
  const soft = (dt: number, time: number) => 1 - Math.exp(-dt / time);
  function tick(now: number) {
    frame = 0; const gone = then ? (now - then) / 1000 : 1 / 60, dt = Math.min(0.05, gone), was = [...off]; then = now;
    if (gone > 0.024) slow++; else slow = Math.max(0, slow - 0.5); if (slow > 24 && sharp > 1) { sharp = Math.max(1, dpr - 0.5); slow = 0; measure(); }
    if (grip) { const [px, py] = pitch(); off = [off[0] - grip.dx / px, off[1] - grip.dy / py]; grip.dx = grip.dy = 0; }
    else if (goal) { // a spring that comes to rest without swinging back, worked out exactly so that it is the same at every frame rate
      const k = WALL.snap, fade = Math.exp(-k * dt); for (const i of [0, 1]) { const x = off[i] - goal[i], b = speed[i] + k * x; off[i] = goal[i] + (x + b * dt) * fade; speed[i] = (speed[i] - b * k * dt) * fade; }
    }
    const pace = [0, 1].map((i) => (off[i] - was[i]) / dt); if (grip) speed = [0, 1].map((i) => speed[i] + (pace[i] - speed[i]) * soft(dt, 0.045)) as [number, number];
    const fast = Math.min(1, Math.max(0, Math.hypot(...speed) - 0.25) / WALL.squeezeAt), want = calm.matches ? 1 : 1 - (1 - WALL.minSqueeze) * fast * (2 - fast); squeeze += (want - squeeze) * soft(dt, want < squeeze ? WALL.shrink : WALL.grow);
    tilt = tilt.map((t, i) => t + (Math.max(-1, Math.min(1, calm.matches ? 0 : -speed[i] / 5)) - t) * soft(dt, 0.12)) as [number, number];
    if (!grip && goal && Math.hypot(off[0] - goal[0], off[1] - goal[1]) < 0.0006 && 1 - squeeze < 0.0015) return rest();
    draw(); if (!grip || Math.hypot(...speed) > 0.01 || 1 - squeeze > 0.002) go(); else then = 0;
  }
  const go = () => { if (!frame && seen) frame = requestAnimationFrame(tick); };
  function rest() { if (goal) off = [mod(goal[0], plan.size), mod(goal[1], 2 * plan.size)]; goal = null; speed = [0, 0]; tilt = [0, 0]; squeeze = 1; then = 0; slow = 0; cancelAnimationFrame(frame); frame = 0; delete box.dataset.moving; draw(); }
  const open = () => reviews[plan.at(...plan.brick(off[0], off[1]))];
  function glideTo(to: [number, number]) {
    const r = reviews[plan.at(...plan.brick(...to))]; box.dataset.open = `${r.id}`; o.onTurn(r); goal = to;
    if (calm.matches || !seen) { rest(); if (seen) for (const x of [canvas, ...labels]) x.animate([{ opacity: 0 }, {}], 220); return; }
    // a swipe never carries the wall past the brick it will stop at
    for (const i of [0, 1]) { const most = WALL.snap * (goal[i] - off[i]); speed[i] = most > 0 ? Math.min(Math.max(speed[i], 0), most) : Math.max(Math.min(speed[i], 0), most); }
    box.dataset.moving = ""; go();
  }

  // a finger outside the oval scrolls the page, and one on it moves the reviews every way
  const down = (e: PointerEvent) => { if (grip || e.button || (e.pointerType !== "mouse" && !(e.target as Element).matches(".wall-hold"))) return; grip = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, dx: 0, dy: 0, far: 0, moving: !!goal, speed }; goal = null; speed = [0, 0]; box.setPointerCapture(e.pointerId); box.dataset.held = ""; };
  const move = (e: PointerEvent) => {
    if (e.pointerId !== grip?.id) return; const dx = e.clientX - grip.x, dy = e.clientY - grip.y; grip.far = Math.max(grip.far, Math.hypot(e.clientX - grip.x0, e.clientY - grip.y0));
    grip.dx += dx; grip.dy += dy; grip.x = e.clientX; grip.y = e.clientY; box.dataset.moving = ""; go();
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== grip?.id) return; const g = grip; grip = null; delete box.dataset.held;
    if (e.type === "pointerup" && g.far <= WALL.tap && !g.moving) { const [x, y, e1] = under(e.clientX, e.clientY), b = plan.brick(x, y), m = plan.middle(...b), here = plan.nearest(...off); if (e1 < 1.03) { if (m[0] === here[0] && m[1] === here[1]) { glideTo(here); return o.onOpen(open()); } return glideTo(plan.nearest(...m)); } }
    if (g.dx || g.dy) { const [px, py] = pitch(); off = [off[0] - g.dx / px, off[1] - g.dy / py]; }
    const run = calm.matches || performance.now() - then > 90 ? 0 : WALL.glide, on = speed.map((s) => Math.max(-3, Math.min(3, s * run))); glideTo(plan.nearest(off[0] + on[0], off[1] + on[1]));
  };
  const key = (e: KeyboardEvent) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (e.key === "Enter") return o.onOpen(open()); if (!way || grip) return; e.preventDefault();
    const from = goal ?? plan.nearest(...off); glideTo(plan.nearest(from[0] + way[0], from[1] + way[1] * 1.05, from));
  };
  const lost = (e: Event) => { e.preventDefault(); cancelAnimationFrame(frame); frame = 0; }, back = () => { try { build(); rest(); } catch { o.onFail(); } };
  build(); const size = new ResizeObserver(measure), look = new MutationObserver(paint), eye = new IntersectionObserver(([x]) => { seen = x.isIntersecting; if (!seen && (goal || grip)) { grip = null; if (!goal) glideTo(plan.nearest(...off)); else rest(); } });
  const on = (add: boolean) => { const f = add ? "addEventListener" : "removeEventListener"; box[f]("pointerdown", down as EventListener); box[f]("pointermove", move as EventListener); box[f]("pointerup", up as EventListener); box[f]("pointercancel", up as EventListener); box[f]("keydown", key as EventListener); canvas[f]("webglcontextlost", lost); canvas[f]("webglcontextrestored", back); night[f]("change", paint); };
  on(true); size.observe(box); eye.observe(box); look.observe(document.documentElement, { attributeFilter: ["data-theme"] }); measure(); paint(); box.dataset.open = `${reviews[0].id}`; o.onReady();
  return {
    /** New reviews from the shop, without a new start. */
    renew(next: Review[]) { const id = open()?.id; reviews = next; plan = layWall(next.length); fill(); for (const el of labels) el.style.visibility = "hidden"; used.clear(); const i = Math.max(0, next.findIndex((r) => r.id === id)); goal = [plan.places.indexOf(i), 0]; box.dataset.open = `${next[i].id}`; grip = null; rest(); },
    stop() { cancelAnimationFrame(frame); on(false); size.disconnect(); eye.disconnect(); look.disconnect(); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
