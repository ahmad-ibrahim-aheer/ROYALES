type Options = { src?: string; tone?: string; onReady: () => void; onHold: () => void };
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/** SPARE is how far the sheet goes past each side of the screen. CARD is the width of the details card and its margins on wide screens, the same as .cloth-card in globals.css. SMOOTH is how many times finer the cloth is drawn than it is worked out. */
const CARD = 480, WIDE = 860, SPARE = 0.35, SMALL = 5200, SMOOTH = 3, FAR = 0.5 / Math.tan((14 * Math.PI) / 180);

/* The points of the cloth come in as a small picture (x, y, height, light). A soft curve goes through them, so every fold is round. */
const VERTEX = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uCloth; uniform vec2 uCells, uTiles, uView; in vec2 at; out vec2 vUv, vOn; out vec3 vN, vP; out float vShade;
vec4 curve(float t){ float s=1.-t; return vec4(s*s*s, 3.*t*t*t-6.*t*t+4., 3.*s*s*s-6.*s*s+4., t*t*t)/6.; }
vec4 slope(float t){ float s=1.-t; return vec4(-s*s, 3.*t*t-4.*t, 4.*s-3.*s*s, t*t)*.5; }
void main(){
  vec2 g=at*uCells, c=min(floor(g), uCells-1.), t=g-c; vec4 a=curve(t.x), b=curve(t.y), da=slope(t.x), db=slope(t.y), p=vec4(0.); vec3 du=vec3(0.), dv=vec3(0.);
  for(int j=0;j<4;j++) for(int i=0;i<4;i++){ vec4 q=texelFetch(uCloth, ivec2(clamp(c+vec2(i-1,j-1), vec2(0.), uCells)), 0); p+=q*a[i]*b[j]; du+=q.xyz*da[i]*b[j]; dv+=q.xyz*a[i]*db[j]; }
  vUv=at; vOn=at*uTiles; vShade=p.w; vN=cross(dv,du); vP=vec3(p.xy, p.z-uView.y);
  gl_Position=vec4(vP.x*2.*uView.y/uView.x, vP.y*2.*uView.y, (-vP.z-.1)*1.02-.1, -vP.z);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv, vOn; in vec3 vN, vP; in float vShade; out vec4 dot_; uniform sampler2D uMap, uWeave; uniform vec3 uDye; uniform float uPlain;
void main(){
  vec3 base=pow(uPlain>.5?uDye:texture(uMap,vUv).rgb, vec3(2.2)), n=normalize(vN), v=normalize(-vP), l=normalize(vec3(-.6,.62,.8)), m=normalize(l+vec3(0.,0.,1.)); if(!gl_FrontFacing) n=-n;
  float lit=(max(dot(n,l),0.)*vShade*.82+(.5+.3*n.y+.5*n.z)*.18*(.4+.6*vShade))/(l.z*.82+.18); // a lamp at the top left and soft light from the room, 1 where the cloth lies flat
  float sheen=max(pow(max(dot(n,normalize(l+v)),0.),14.)-pow(m.z,14.),0.)*vShade, rim=pow(1.-max(dot(n,v),0.),3.)*vShade, thread=(texture(uWeave,vOn).r-.45)*.2;
  vec3 c=base*lit*(1.+thread)+sheen*(.03+.45*base)+rim*base*.3; dot_=vec4(mix(c*12.92, 1.055*pow(max(c,vec3(.0031)),vec3(1./2.4))-.055, step(.0031,c)), 1.);
}`;
/** The threads of the cloth, seen from close by: over and under, and no two threads quite the same. */
const THREADS = 256;
const weave = () => {
  const n = THREADS, one = 4, d = new Uint8Array(n * n), some = () => Array.from({ length: n / one }, () => Math.random() - 0.5), across = some(), along = some();
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = Math.floor(x / one), j = Math.floor(y / one), over = (i + j) % 2, u = ((x % one) + 0.5) / one - 0.5, v = ((y % one) + 0.5) / one - 0.5;
    d[y * n + x] = 128 + (over ? 40 - 260 * u * u : 10 - 260 * v * v) + 46 * (over ? along[i] : across[j]) + 14 * (Math.random() - 0.5);
  }
  return d;
};

/**
 * Fills the screen with a sheet of cloth, plain in its colour or with the photo of the item on it. It lies flat, as on a
 * table. Threads hardly stretch, so when a hand takes the cloth it gathers in the fingers, folds run out from them, and the
 * rest slides along over the table. It smooths out when it is let go.
 * One unit is the height of the screen. The sheet is larger than the screen, so its edges are never seen.
 */
export function startSilk(canvas: HTMLCanvasElement, { src, tone, onReady, onHold }: Options) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, box = canvas.parentElement!, area = canvas.closest<HTMLElement>(".cloth") ?? box;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "low-power", failIfMajorPerformanceCaveat: true }); if (!gl) throw new Error("This browser has no 3D.");
  const program = gl.createProgram();
  for (const [kind, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); }
  gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "The cloth cannot be drawn.");
  gl.useProgram(program); gl.enable(gl.DEPTH_TEST); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const at = (name: string) => gl.getUniformLocation(program, name), uDye = at("uDye");
  const [cloth, map, fine] = ["uCloth", "uMap", "uWeave"].map((name, i) => { const t = gl.createTexture(); gl.uniform1i(at(name), i); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); return t; });
  const soft = (wrap: number) => { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); };
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic"); if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, THREADS, THREADS, 0, gl.RED, gl.UNSIGNED_BYTE, weave()); soft(gl.REPEAT);
  gl.uniform1f(at("uPlain"), src ? 0 : 1);
  const spots = gl.createBuffer(), order = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, spots); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order); gl.enableVertexAttribArray(gl.getAttribLocation(program, "at"));

  const colour = rgb(tone ?? "#d9a53a"); let wanted = [...colour];
  let w = 0, h = 0, a = 1, NX = 1, NY = 1, count = 0, corners = 0, stepX = 1, stepY = 1, picture: HTMLImageElement | undefined;
  /* P holds x, y, height and light of every point, one after the other */
  let P = new Float32Array(), home = P, old = P, grip = P, loose = P;

  /** The picture drawn on the sheet. The edges of the photo go on to the edges of the sheet. */
  const paint = () => {
    const tall = h * (1 + 2 * SPARE), H = Math.min(2048, Math.round(tall * Math.min(devicePixelRatio, 2))), k = H / tall, W = Math.round((w + 2 * SPARE * h) * k), c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d")!, wide = w > WIDE; g.fillStyle = "#d9a53a"; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = "high";
    if (picture) {
      const iw = picture.naturalWidth, ih = picture.naturalHeight, mid = W / 2 - (wide ? (CARD / 2) * k : 0), size = Math.max(H / ih, wide ? 0 : W / iw), dw = iw * size, dh = ih * size;
      const x = dw < W ? mid - dw / 2 : (W - dw) / 2, y = (H - dh) / 2;
      if (x > 0) g.drawImage(picture, 0, 0, 1, ih, 0, y, x + 1, dh); if (x + dw < W) g.drawImage(picture, iw - 1, 0, 1, ih, x + dw - 1, y, W - x - dw + 1, dh);
      g.drawImage(picture, x, y, dw, dh);
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, map); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); soft(gl.CLAMP_TO_EDGE);
  };
  const size = () => {
    const nw = Math.max(1, box.clientWidth), nh = Math.max(1, box.clientHeight); if (nw === w && nh === h) return;
    w = nw; h = nh; a = w / h; const ratio = Math.min(devicePixelRatio, 2); canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); gl.viewport(0, 0, canvas.width, canvas.height);
    const W = a + 2 * SPARE, H = 1 + 2 * SPARE; NY = Math.round(Math.sqrt((SMALL * H) / W)); NX = Math.round(SMALL / NY); count = (NX + 1) * (NY + 1); stepX = W / NX; stepY = H / NY;
    P = new Float32Array(count * 4); grip = new Float32Array(count); loose = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const x = i % (NX + 1), y = (i - x) / (NX + 1); P.set([x * stepX - W / 2, H / 2 - y * stepY, 0.0004 * Math.random(), 1], i * 4); // never perfectly flat, so it knows where to fold
      loose[i] = Math.min(1, Math.min(x, NX - x) * stepX / 0.12, Math.min(y, NY - y) * stepY / 0.12);
    }
    home = P.slice(); old = P.slice();
    const X = NX * SMOOTH + 1, Y = NY * SMOOTH + 1, grid = new Float32Array(X * Y * 2), index = new Uint32Array((X - 1) * (Y - 1) * 6); let n = 0;
    for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) { const i = y * X + x; grid[i * 2] = x / (X - 1); grid[i * 2 + 1] = y / (Y - 1); if (x < X - 1 && y < Y - 1) { index.set([i, i + X, i + 1, i + 1, i + X, i + X + 1], n); n += 6; } }
    corners = n; gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW); gl.vertexAttribPointer(gl.getAttribLocation(program, "at"), 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(at("uCells"), NX, NY); gl.uniform2f(at("uView"), a, FAR); gl.uniform2f(at("uTiles"), (w + 2 * SPARE * h) / 150, (h * H) / 150);
    if (picture) paint();
  };

  /* The hand: where it touched the screen, which place of the flat cloth it took, how far that place should go, and how far it is */
  const hand = { held: false, fromX: 0, fromY: 0, atX: 0, atY: 0, wasX: 0, wasY: 0, toX: 0, toY: 0, x: 0, y: 0, up: 0 };
  const place = (cx: number, cy: number) => { const r = canvas.getBoundingClientRect(); return [((cx - r.left) / r.width - 0.5) * a, 0.5 - (cy - r.top) / r.height]; };
  const move = (cx: number, cy: number) => {
    const [x, y] = place(cx, cy), dx = x - hand.fromX + hand.wasX, dy = y - hand.fromY + hand.wasY, far = Math.hypot(dx, dy) || 1, k = (0.42 * Math.tanh(far / 0.42)) / far; hand.toX = dx * k; hand.toY = dy * k; // the further it is pulled, the tighter it gets
  };
  const grab = (cx: number, cy: number) => {
    const [x, y] = place(cx, cy); let k = 0, near = 9; for (let i = 0; i < P.length; i += 4) { const d = Math.hypot(P[i] - x, P[i + 1] - y); if (d < near) { near = d; k = i; } }
    Object.assign(hand, { held: true, fromX: x, fromY: y, atX: home[k], atY: home[k + 1], up: P[k + 2] }); hand.wasX = hand.toX = hand.x = P[k] - home[k]; hand.wasY = hand.toY = hand.y = P[k + 1] - home[k + 1]; onHold(); wake();
    for (let i = 0; i < count; i++) { const dx = home[i * 4] - hand.atX, dy = home[i * 4 + 1] - hand.atY; grip[i] = Math.exp(-(dx * dx + dy * dy) / 0.0045) * loose[i]; }
  };
  const drop = () => { hand.held = false; hand.toX = hand.toY = 0; }; // it falls, and then slides back by itself

  /** Brings two points back to their distance. Threads resist being stretched, and less being pushed together. */
  const pull = (p: number, q: number, rest: number, stretch: number, push: number) => {
    const dx = P[q] - P[p], dy = P[q + 1] - P[p + 1], dz = P[q + 2] - P[p + 2], len = Math.hypot(dx, dy, dz) || 1e-6, k = ((len - rest) / len) * (len > rest ? stretch : push);
    P[p] += dx * k; P[p + 1] += dy * k; P[p + 2] += dz * k; P[q] -= dx * k; P[q + 1] -= dy * k; P[q + 2] -= dz * k;
  };
  /** A fold never goes over itself: q stays on its side of p, along x or y. */
  const apart = (p: number, q: number, least: number) => { const d = (least - P[q] + P[p]) / 2; if (d > 0) { P[p] -= d; P[q] += d; } };
  const B = 5, D = 3; // how many points a fold is wide, straight and across
  let quiet = 0, rest = 1; // steps in a row without any movement, and how much the cloth smooths itself out
  const step = () => {
    let most = 0; for (let i = 0; i < 3; i++) { const d = wanted[i] - colour[i]; colour[i] += d * 0.09; most = Math.max(most, Math.abs(d) / 100); }
    const quick = hand.held ? 0.3 : 0.035; hand.x += (hand.toX - hand.x) * quick; hand.y += (hand.toY - hand.y) * quick; hand.up += ((hand.held ? 0.13 : 0) - hand.up) * (hand.held ? 0.12 : 0.07); const going = hand.held || Math.hypot(hand.x, hand.y) + hand.up > 0.002;
    const R = NX + 1, across = Math.hypot(stepX, stepY); rest = going ? 0.0006 : Math.min(0.011, rest + 0.0001);
    for (let i = 0, k = 0; i < count; i++, k += 4) {
      const x = P[k], y = P[k + 1], z = P[k + 2], hx = home[k], hy = home[k + 1], hold = rest + 0.12 * (1 - loose[i]) ** 2, slide = z < 0.003 ? 0.72 : 0.965; // the table slows down what lies on it, the air hardly
      const vx = (x - old[k]) * slide, vy = (y - old[k + 1]) * slide, vz = (z - old[k + 2]) * 0.95; old[k] = x; old[k + 1] = y; old[k + 2] = z;
      most = Math.max(most, Math.abs(vx), Math.abs(vy), Math.abs(vz));
      P[k] = x + vx + (hx - x) * hold; P[k + 1] = y + vy + (hy - y) * hold; P[k + 2] = z + vz - Math.min(0.0007, z * 0.05) + (home[k + 2] - z) * hold;
    }
    for (let n = 0; n < 6; n++) {
      if (going) for (let i = 0, k = 0; i < count; i++, k += 4) { const g = grip[i]; if (g > 0.35) { // the fingers draw the cloth between them together
        const t = Math.min(1, g * 1.3) * 0.5, near = 1 - 0.3 * Math.min(1, hand.up / 0.1); P[k] += (hand.atX + (home[k] - hand.atX) * near + hand.x - P[k]) * t; P[k + 1] += (hand.atY + (home[k + 1] - hand.atY) * near + hand.y - P[k + 1]) * t; P[k + 2] += (hand.up * g - P[k + 2]) * t; } }
      for (let c = 0; c < count; c++) {
        const i = n % 2 ? count - 1 - c : c, x = i % R, y = (i - x) / R, k = i * 4; // from both ends in turn, so the cloth has no favourite side
        if (x < NX) { pull(k, k + 4, stepX, 0.48, 0.12); apart(k, k + 4, stepX * 0.2); } if (y < NY) { pull(k, k + R * 4, stepY, 0.48, 0.12); apart(k + R * 4 + 1, k + 1, stepY * 0.2); }
        if (n % 2) { // stiff enough for wide, round folds, the same in every direction
          if (x < NX && y < NY) { pull(k, k + R * 4 + 4, across, 0.3, 0.06); pull(k + 4, k + R * 4, across, 0.3, 0.06); }
          if (x <= NX - B) pull(k, k + B * 4, stepX * B, 0, 0.2); if (y <= NY - B) pull(k, k + R * B * 4, stepY * B, 0, 0.2); if (x <= NX - D && y <= NY - D) { pull(k, k + (R + 1) * D * 4, across * D, 0, 0.14); pull(k + D * 4, k + R * D * 4, across * D, 0, 0.14); }
        }
        if (P[k + 2] < 0) P[k + 2] = 0; // the table
      }
    }
    quiet = going || most > 2e-5 ? 0 : quiet + 1;
  };
  /** Shadows: folds keep the lamp at the top left from the cloth behind them, and little light gets into a crease. */
  const shadows = () => {
    const R = NX + 1, one = Math.hypot(stepX, stepY);
    for (let i = 0; i < count; i++) {
      const x = i % R, y = (i - x) / R, z = P[i * 4 + 2]; let dark = 0, low = 0;
      for (let n = 1; n <= 9 && x - n >= 0 && y - n >= 0; n++) dark = Math.max(dark, P[(i - n * (R + 1)) * 4 + 2] - z - n * one * 0.75);
      if (x > 1 && y > 1 && x < NX - 1 && y < NY - 1) low = (P[(i - 2) * 4 + 2] + P[(i + 2) * 4 + 2] + P[(i - 2 * R) * 4 + 2] + P[(i + 2 * R) * 4 + 2]) / 4 - z;
      P[i * 4 + 3] = 1 - 0.55 * Math.min(1, dark / 0.025) - 0.4 * Math.min(1, Math.max(0, low - 0.001) / 0.03);
    }
  };
  let raf = 0, last = 0, left = 0, visible = true, shown = false;
  const draw = () => {
    shadows(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, cloth); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, NX + 1, NY + 1, 0, gl.RGBA, gl.FLOAT, P); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.uniform3fv(uDye, colour); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawElements(gl.TRIANGLES, corners, gl.UNSIGNED_INT, 0);
  };
  const loop = (now: number) => {
    raf = 0; left = Math.min(0.05, left + (now - last) / 1000); last = now;
    while (left >= 1 / 60) { step(); left -= 1 / 60; }
    draw(); if (visible && !document.hidden && quiet < 30) raf = requestAnimationFrame(loop);
  };
  const wake = () => { if (!shown) return; if (calm) draw(); else if (!raf && visible && !document.hidden) { last = performance.now(); quiet = 0; raf = requestAnimationFrame(loop); } };

  const free = (e: Event) => !(e.target as Element).closest(".cloth-card, a, button"); // the details card is not cloth
  const end = new AbortController(), on = { signal: end.signal, passive: true };
  area.addEventListener("pointerdown", (e) => { if (e.pointerType !== "touch" && e.button === 0 && free(e)) grab(e.clientX, e.clientY); }, on);
  addEventListener("pointermove", (e) => { if (e.pointerType !== "touch" && hand.held) move(e.clientX, e.clientY); }, on);
  addEventListener("pointerup", drop, on); addEventListener("blur", drop, on);
  // Touch events go on while the page scrolls, pointer events do not
  area.addEventListener("touchstart", (e) => { if (free(e)) grab(e.touches[0].clientX, e.touches[0].clientY); }, on);
  area.addEventListener("touchmove", (e) => { if (hand.held) move(e.touches[0].clientX, e.touches[0].clientY); }, on);
  area.addEventListener("touchend", drop, on); area.addEventListener("touchcancel", drop, on);
  document.addEventListener("visibilitychange", wake, on);
  const ro = new ResizeObserver(() => { size(); wake(); }); ro.observe(box);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }); io.observe(canvas);
  size();
  const show = () => { if (end.signal.aborted) return; if (picture) paint(); shown = true; wake(); onReady(); };
  if (src) { const im = new Image(); im.onload = () => { picture = im; show(); }; im.src = src; } else show();
  const dye = (hex: string) => { wanted = rgb(hex); if (calm) wanted.forEach((c, i) => { colour[i] = c; }); wake(); };
  const stop = () => { end.abort(); cancelAnimationFrame(raf); visible = false; ro.disconnect(); io.disconnect(); [cloth, map, fine].forEach((t) => gl.deleteTexture(t)); gl.deleteBuffer(spots); gl.deleteBuffer(order); gl.deleteProgram(program); };
  return { stop, dye };
}
