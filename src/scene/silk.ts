import * as THREE from "three";

type Points = Float32Array<ArrayBufferLike>;
type Options = { src?: string; tone?: string; onReady: () => void; onHold: () => void };
const rgb = (hex: string) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number]);
/** SPARE is how far the sheet goes past each side of the screen. CARD is the width of the details card and its margins on wide screens, the same as .cloth-card in globals.css. */
const CARD = 480, WIDE = 860, SPARE = 0.3, SMALL = 5200;
/** The threads of the cloth, seen from close by: over and under, and no two threads quite the same. */
const weave = () => {
  const n = 256, one = 4, d = new Uint8Array(n * n * 4), some = () => Array.from({ length: n / one }, () => Math.random() - 0.5), across = some(), along = some();
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = Math.floor(x / one), j = Math.floor(y / one), over = (i + j) % 2, u = ((x % one) + 0.5) / one - 0.5, v = ((y % one) + 0.5) / one - 0.5;
    d.fill(128 + (over ? 40 - 260 * u * u : 10 - 260 * v * v) + 46 * (over ? along[i] : across[j]) + 14 * (Math.random() - 0.5), (y * n + x) * 4, (y * n + x) * 4 + 4);
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
};

/**
 * Fills the screen with a sheet of cloth, plain in its colour or with the photo of the item on it. It lies flat, as on a
 * table. Threads hardly stretch, so when a hand takes the cloth it has to rise in folds, and it smooths out when it is let go.
 * One unit is the height of the screen. The sheet is larger than the screen, so its edges are never seen.
 */
export function startSilk(canvas: HTMLCanvasElement, { src, tone, onReady, onHold }: Options) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, box = canvas.parentElement!, area = canvas.closest<HTMLElement>(".cloth") ?? box;
  const renderer = new THREE.WebGLRenderer({ canvas, failIfMajorPerformanceCaveat: true, antialias: true, powerPreference: "low-power" });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20), map = { value: null as THREE.Texture | null }, colour = { value: rgb(tone ?? "#d9a53a") }, wanted = colour.value.clone(); scene.background = new THREE.Color(tone ?? "#d9a53a");
  const fine = weave(), tiles = { value: new THREE.Vector2() }, mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uMap: map, uDye: colour, uPlain: { value: src ? 0 : 1 }, uWeave: { value: fine }, uTiles: tiles },
    vertexShader: `attribute float shade; uniform vec2 uTiles; varying vec2 vUv; varying vec2 vOn; varying vec3 vN; varying vec3 vP; varying float vShade; void main(){ vUv=uv; vOn=uv*uTiles; vShade=shade; vN=normalMatrix*normal; vec4 p=modelViewMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 vUv; varying vec2 vOn; varying vec3 vN; varying vec3 vP; varying float vShade; uniform sampler2D uMap; uniform sampler2D uWeave; uniform vec3 uDye; uniform float uPlain;
    void main(){ vec3 t=uPlain>.5?pow(uDye,vec3(2.2)):texture2D(uMap,vUv).rgb;
      vec3 n=normalize(vN), up=vec3(0.,0.,1.); if(!gl_FrontFacing) n=-n; vec3 v=normalize(-vP), l=normalize(vec3(-.6,.62,.8)), m=normalize(l+up);
      float lit=(max(dot(n,l),0.)*vShade*.82+(.5+.5*n.y*.6+.5*n.z)*.18*(.4+.6*vShade))/(l.z*.82+.18); // a lamp at the top left and soft light from the room, 1 where the cloth lies flat
      float sheen=max(pow(max(dot(n,m),0.),14.)-pow(m.z,14.),0.)*vShade, rim=pow(1.-max(dot(n,v),0.),3.)*vShade;
      float thread=(texture2D(uWeave,vOn).r-.45)*.2;
      gl_FragColor=vec4(t*lit*(1.+thread)+sheen*(.03+.45*t)+rim*t*.3,1.);
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.frustumCulled = false; scene.add(mesh);
  let w = 0, h = 0, a = 1, NX = 1, NY = 1, count = 0, P: Points = new Float32Array(), home = P, shade = P, old = P, restX = P, restY = P, grip = P, loose = P, picture: HTMLImageElement | undefined;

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
    map.value?.dispose(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; map.value = t;
  };
  const size = () => {
    const nw = Math.max(1, box.clientWidth), nh = Math.max(1, box.clientHeight); if (nw === w && nh === h) return;
    w = nw; h = nh; a = w / h; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
    camera.aspect = a; camera.position.z = 0.5 / Math.tan(THREE.MathUtils.degToRad(14)); camera.updateProjectionMatrix();
    NY = Math.round(Math.sqrt((SMALL * (1 + 2 * SPARE)) / (a + 2 * SPARE))); NX = Math.round(SMALL / NY); count = (NX + 1) * (NY + 1);
    mesh.geometry.dispose(); const geo = new THREE.PlaneGeometry(a + 2 * SPARE, 1 + 2 * SPARE, NX, NY); mesh.geometry = geo; P = geo.attributes.position.array as Float32Array;
    for (let k = 0; k < P.length; k += 3) P[k + 2] = 0.0004 * Math.random(); // never perfectly flat, so it knows where to fold
    shade = new Float32Array(count).fill(1); geo.setAttribute("shade", new THREE.BufferAttribute(shade, 1)); tiles.value.set((w + 2 * SPARE * h) / 150, (h * (1 + 2 * SPARE)) / 150);
    home = new Float32Array(P); old = new Float32Array(P); restX = new Float32Array(count); restY = new Float32Array(count); grip = new Float32Array(count); loose = new Float32Array(count);
    const far = (i: number, j: number) => Math.hypot(home[i * 3] - home[j * 3], home[i * 3 + 1] - home[j * 3 + 1], home[i * 3 + 2] - home[j * 3 + 2]);
    for (let i = 0; i < count; i++) { loose[i] = Math.min(1, Math.max(0, Math.min(a / 2 + SPARE - Math.abs(home[i * 3]), 0.5 + SPARE - Math.abs(home[i * 3 + 1])) / 0.12)); if ((i + 1) % (NX + 1)) restX[i] = far(i, i + 1); if (i + NX + 1 < count) restY[i] = far(i, i + NX + 1); }
    if (picture) paint();
  };

  const hand = { held: false, dx: 0, dy: 0, fromX: 0, fromY: 0 };
  const place = (cx: number, cy: number) => { const r = canvas.getBoundingClientRect(); return [((cx - r.left) / r.width - 0.5) * a, 0.5 - (cy - r.top) / r.height]; };
  const move = (cx: number, cy: number) => {
    const [x, y] = place(cx, cy), dx = x - hand.fromX, dy = y - hand.fromY, far = Math.hypot(dx, dy) || 1, k = (0.3 * Math.tanh(far / 0.3)) / far; hand.dx = dx * k; hand.dy = dy * k; // the further it is pulled, the tighter it gets
  };
  const grab = (cx: number, cy: number) => {
    [hand.fromX, hand.fromY] = place(cx, cy); hand.held = true; hand.dx = hand.dy = 0; onHold(); wake();
    for (let i = 0; i < count; i++) { const dx = P[i * 3] - hand.fromX, dy = P[i * 3 + 1] - hand.fromY; grip[i] = Math.exp(-(dx * dx + dy * dy) / 0.012) * loose[i]; }
  };
  const drop = () => { hand.held = false; };

  /** Brings two points back to their distance. Threads resist being stretched, and less being pushed together. */
  const pull = (p: number, q: number, rest: number, stretch: number, push: number) => {
    const dx = P[q] - P[p], dy = P[q + 1] - P[p + 1], dz = P[q + 2] - P[p + 2], len = Math.hypot(dx, dy, dz) || 1e-6, k = ((len - rest) / len) * (len > rest ? stretch : push);
    P[p] += dx * k; P[p + 1] += dy * k; P[p + 2] += dz * k; P[q] -= dx * k; P[q + 1] -= dy * k; P[q + 2] -= dz * k;
  };
  let quiet = 0; // steps in a row without any movement
  const step = () => {
    let most = colour.value.distanceTo(wanted) / 100; colour.value.lerp(wanted, 0.09); const R = NX + 1, flat = hand.held ? 0.004 : 0.008;
    for (let i = 0, k = 0; i < count; i++, k += 3) {
      const x = P[k], y = P[k + 1], z = P[k + 2], hx = home[k], hy = home[k + 1], g = hand.held ? grip[i] : 0, hold = flat * (1 - g) + 0.2 * (1 - loose[i]); // the edges stay outside the screen
      const vx = (x - old[k]) * 0.9, vy = (y - old[k + 1]) * 0.9, vz = (z - old[k + 2]) * 0.9; old[k] = x; old[k + 1] = y; old[k + 2] = z;
      most = Math.max(most, Math.abs(vx), Math.abs(vy), Math.abs(vz));
      P[k] = x + vx + (hx - x) * hold; P[k + 1] = y + vy + (hy - y) * hold; P[k + 2] = z + vz + (home[k + 2] - z) * hold;
    }
    for (let n = 0; n < 6; n++) {
      if (hand.held) for (let i = 0, k = 0; i < count; i++, k += 3) { const g = grip[i]; if (g > 0.3) { const t = Math.min(1, g * 1.2) * 0.4; P[k] += (home[k] + hand.dx - P[k]) * t; P[k + 1] += (home[k + 1] + hand.dy - P[k + 1]) * t; P[k + 2] += (0.1 * g - P[k + 2]) * t; } }
      for (let c = 0; c < count; c++) {
        const i = n % 2 ? count - 1 - c : c, x = i % R, y = (i - x) / R, k = i * 3; // from both ends in turn, so the cloth has no favourite side
        if (x < NX) pull(k, k + 3, restX[i], 0.48, 0.4); if (y < NY) pull(k, k + R * 3, restY[i], 0.48, 0.4);
        if (n % 2) { if (x < NX - 2) pull(k, k + 9, restX[i] * 3, 0, 0.12); if (y < NY - 2) pull(k, k + R * 9, restY[i] * 3, 0, 0.12); if (x < NX && y < NY) { const far = Math.hypot(restX[i], restY[i]); pull(k, k + R * 3 + 3, far, 0.12, 0.05); pull(k + 3, k + R * 3, far, 0.12, 0.05); } } // stiff enough for wide, round folds
        if (P[k + 2] < 0) P[k + 2] = 0; // the table
      }
    }
    quiet = hand.held || most > 2e-5 ? 0 : quiet + 1;
  };
  /** Shadows: folds keep the lamp at the top left from the cloth behind them, and little light gets into a crease. */
  const shadows = () => {
    const R = NX + 1, one = restX[0] * Math.SQRT2;
    for (let i = 0; i < count; i++) {
      const x = i % R, y = (i - x) / R, z = P[i * 3 + 2]; let dark = 0, low = 0;
      for (let n = 1; n <= 7 && x - n >= 0 && y - n >= 0; n++) dark = Math.max(dark, P[(i - n * (R + 1)) * 3 + 2] - z - n * one * 0.75);
      if (x > 1 && y > 1 && x < NX - 1 && y < NY - 1) low = (P[(i - 2) * 3 + 2] + P[(i + 2) * 3 + 2] + P[(i - 2 * R) * 3 + 2] + P[(i + 2 * R) * 3 + 2]) / 4 - z;
      shade[i] = 1 - 0.55 * Math.min(1, dark / 0.02) - 0.4 * Math.min(1, Math.max(0, low - 0.001) / 0.03);
    }
    mesh.geometry.attributes.shade.needsUpdate = true;
  };
  let raf = 0, last = 0, left = 0, visible = true, shown = false;
  const draw = () => { mesh.geometry.attributes.position.needsUpdate = true; mesh.geometry.computeVertexNormals(); shadows(); renderer.render(scene, camera); };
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
  const dye = (hex: string) => { wanted.copy(rgb(hex)); if (calm) colour.value.copy(wanted); wake(); };
  const stop = () => { end.abort(); cancelAnimationFrame(raf); visible = false; ro.disconnect(); io.disconnect(); map.value?.dispose(); fine.dispose(); mesh.geometry.dispose(); mat.dispose(); renderer.dispose(); };
  return { stop, dye };
}
