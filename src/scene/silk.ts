import * as THREE from "three";

type Points = Float32Array<ArrayBufferLike>;
type Options = { src?: string; tone?: string; onReady: () => void; onHold: () => void };
/** SPARE is how far the sheet goes past each side of the screen. CARD is the width of the details card and its margins on wide screens, the same as .cloth-card in globals.css. */
const CARD = 480, WIDE = 860, SPARE = 0.17, SMALL = 2600;

/**
 * Fills the screen with a sheet of silk that has the item on it. Every point is pulled back to its own place and to
 * its neighbours, so a hand can grab the sheet and scrolling can shake it, and it always settles again.
 * One unit is the height of the screen. The sheet is larger than the screen, so its edges are never seen.
 */
export function startSilk(canvas: HTMLCanvasElement, { src, tone, onReady, onHold }: Options) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, box = canvas.parentElement!, area = canvas.closest<HTMLElement>(".cloth") ?? box;
  const renderer = new THREE.WebGLRenderer({ canvas, failIfMajorPerformanceCaveat: true, antialias: true, powerPreference: "low-power" });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20), map = { value: null as THREE.Texture | null }; scene.background = new THREE.Color(tone ?? "#d9a53a");
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uMap: map },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main(){ vUv=uv; vN=normalMatrix*normal; vec4 p=modelViewMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vP; uniform sampler2D uMap;
    float shine(vec3 n, vec3 l, vec3 v, float k){ return pow(max(dot(n,normalize(l+v)),0.),k); }
    void main(){ vec3 t=texture2D(uMap,vUv).rgb, n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 v=normalize(-vP), f=vec3(0.,0.,1.);
      vec3 l=normalize(vec3(-.55,.6,.7)), m=normalize(vec3(.8,-.15,.55)); float d=dot(n,l)-dot(f,l);
      float s=max(shine(n,l,v,22.)-shine(f,l,v,22.),0.)*.34+max(shine(n,m,v,30.)-shine(f,m,v,30.),0.)*.16;
      gl_FragColor=vec4(t*clamp(1.+d*1.25,.35,1.5)+s*(.35+.65*t),1.);
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.frustumCulled = false; scene.add(mesh);
  let w = 0, h = 0, a = 1, NX = 1, NY = 1, count = 0, P: Points = new Float32Array(), home = P, old = P, restX = P, restY = P, grip = P, loose = P, picture: HTMLImageElement | undefined;

  /** The item drawn on the sheet: cut out clothes stand on the colour of the sheet, a photo covers it. */
  const paint = () => {
    const tall = h * (1 + 2 * SPARE), H = Math.min(2048, Math.round(tall * Math.min(devicePixelRatio, 2))), k = H / tall, W = Math.round((w + 2 * SPARE * h) * k), c = document.createElement("canvas"); c.width = W; c.height = H;
    const g = c.getContext("2d")!, wide = w > WIDE; g.fillStyle = tone ?? "#d9a53a"; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = "high";
    if (picture) {
      const iw = picture.naturalWidth, ih = picture.naturalHeight, mid = W / 2 - (wide ? (CARD / 2) * k : 0), size = tone ? (h * (wide ? 1.08 : 1.02) * k) / ih : Math.max(H / ih, wide ? 0 : W / iw), dw = iw * size, dh = ih * size;
      const x = tone || dw < W ? mid - dw / 2 : (W - dw) / 2, y = tone ? H - dh - 0.05 * h * k : (H - dh) / 2;
      if (!tone) { if (x > 0) g.drawImage(picture, 0, 0, 1, ih, 0, y, x + 1, dh); if (x + dw < W) g.drawImage(picture, iw - 1, 0, 1, ih, x + dw - 1, y, W - x - dw + 1, dh); } // the edge of the photo goes on to the edge of the sheet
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
    for (let k = 0; k < P.length; k += 3) { const x = P[k], y = P[k + 1]; P[k + 2] = 0.026 * Math.sin(x * 5.1 + y * 2.3) + 0.012 * Math.sin(x * 8.7 - y * 3.4 + 1.3) + 0.006 * Math.sin(y * 9 + x * 2); } // soft folds, also when nothing moves
    home = new Float32Array(P); old = new Float32Array(P); restX = new Float32Array(count); restY = new Float32Array(count); grip = new Float32Array(count); loose = new Float32Array(count);
    const far = (i: number, j: number) => Math.hypot(home[i * 3] - home[j * 3], home[i * 3 + 1] - home[j * 3 + 1], home[i * 3 + 2] - home[j * 3 + 2]);
    for (let i = 0; i < count; i++) { loose[i] = Math.min(1, Math.max(0, Math.min(a / 2 + SPARE - Math.abs(home[i * 3]), 0.5 + SPARE - Math.abs(home[i * 3 + 1])) / SPARE)); if ((i + 1) % (NX + 1)) restX[i] = far(i, i + 1); if (i + NX + 1 < count) restY[i] = far(i, i + NX + 1); }
    if (map.value) paint();
  };

  const hand = { x: 9, y: 9, vx: 0, vy: 0, seen: 0, held: false, dx: 0, dy: 0, fromX: 0, fromY: 0 };
  const place = (cx: number, cy: number) => { const r = canvas.getBoundingClientRect(); return [((cx - r.left) / r.width - 0.5) * a, 0.5 - (cy - r.top) / r.height]; };
  const move = (cx: number, cy: number) => {
    const [x, y] = place(cx, cy), now = performance.now(), cap = (v: number) => Math.max(-0.09, Math.min(0.09, v));
    if (now - hand.seen < 90) { hand.vx = cap(hand.vx + (x - hand.x) * 0.4); hand.vy = cap(hand.vy + (y - hand.y) * 0.4); }
    hand.x = x; hand.y = y; hand.seen = now;
    if (hand.held) { const dx = x - hand.fromX, dy = y - hand.fromY, far = Math.hypot(dx, dy) || 1, k = (0.34 * Math.tanh(far / 0.34)) / far; hand.dx = dx * k; hand.dy = dy * k; } // the further it is pulled, the tighter it gets
  };
  const grab = (cx: number, cy: number) => {
    [hand.fromX, hand.fromY] = place(cx, cy); hand.held = true; hand.dx = hand.dy = 0; onHold();
    for (let i = 0; i < count; i++) { const dx = P[i * 3] - hand.fromX, dy = P[i * 3 + 1] - hand.fromY; grip[i] = Math.exp(-(dx * dx + dy * dy) / 0.07) * loose[i]; }
  };
  const drop = () => { hand.held = false; };
  let surge = 0, seenY = scrollY;
  const onScroll = () => { surge = Math.max(-0.16, Math.min(0.16, surge + ((scrollY - seenY) / h) * 0.35)); seenY = scrollY; };

  const pull = (p: number, q: number, rest: number) => {
    const dx = P[q] - P[p], dy = P[q + 1] - P[p + 1], dz = P[q + 2] - P[p + 2], len = Math.hypot(dx, dy, dz) || 1e-6, k = ((len - rest) / len) * 0.32;
    P[p] += dx * k; P[p + 1] += dy * k; P[p + 2] += dz * k; P[q] -= dx * k; P[q + 1] -= dy * k; P[q + 2] -= dz * k;
  };
  const step = (t: number) => {
    const speed = Math.min(0.12, Math.hypot(hand.vx, hand.vy));
    for (let i = 0, k = 0; i < count; i++, k += 3) {
      const x = P[k], y = P[k + 1], z = P[k + 2], hx = home[k], hy = home[k + 1], g = hand.held ? grip[i] : 0, hold = 0.011 * (1 - g) + 0.12 * (1 - loose[i]); // the edges stay outside the screen
      let fx = (hx - x) * hold, fy = (hy - y) * hold, fz = (home[k + 2] - z) * hold;
      fz += (Math.sin(hx * 5 + hy * 2 + t * 1.1) + Math.sin(hy * 7 - t * 1.5 + hx * 3)) * 0.00016; // a little air
      if (g > 0.01) { fx += (hx + hand.dx * g - x) * 0.2 * g; fy += (hy + hand.dy * g - y) * 0.2 * g; fz += (0.06 * g + home[k + 2] - z) * 0.1 * g; }
      else { const dx = x - hand.x, dy = y - hand.y, near = Math.exp(-(dx * dx + dy * dy) / 0.045); if (near > 0.01) { fx += hand.vx * near * 0.02; fy += hand.vy * near * 0.02; fz += speed * near * 0.05; } }
      if (Math.abs(surge) > 1e-4) { const wave = Math.sin(hy * 8 + hx * 3.2 + t * 7); fy += surge * 0.022 * (0.55 + 0.45 * Math.sin(hx * 4.3 + hy)); fz += surge * 0.05 * wave; }
      const vx = (x - old[k]) * 0.957, vy = (y - old[k + 1]) * 0.957, vz = (z - old[k + 2]) * 0.957; old[k] = x; old[k + 1] = y; old[k + 2] = z;
      P[k] = x + vx + fx; P[k + 1] = y + vy + fy; P[k + 2] = z + vz + fz;
    }
    for (let n = 0; n < 2; n++) for (let y = 0, i = 0; y <= NY; y++) for (let x = 0; x <= NX; x++, i++) { if (x < NX) pull(i * 3, i * 3 + 3, restX[i]); if (y < NY) pull(i * 3, (i + NX + 1) * 3, restY[i]); }
    hand.vx *= 0.86; hand.vy *= 0.86; surge *= 0.9;
  };
  let raf = 0, last = 0, left = 0, time = 0, visible = true;
  const draw = () => { mesh.geometry.attributes.position.needsUpdate = true; mesh.geometry.computeVertexNormals(); renderer.render(scene, camera); };
  const loop = (now: number) => {
    raf = 0; left = Math.min(0.05, left + (now - last) / 1000); last = now;
    while (left >= 1 / 60) { time += 1 / 60; step(time); left -= 1 / 60; }
    draw(); if (visible && !document.hidden) raf = requestAnimationFrame(loop);
  };
  const wake = () => { if (!map.value) return; if (calm) draw(); else if (!raf && visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };

  const free = (e: Event) => !(e.target as Element).closest(".cloth-card, a, button"); // the details card is not cloth
  const end = new AbortController(), on = { signal: end.signal, passive: true };
  area.addEventListener("pointerdown", (e) => { if (e.pointerType !== "touch" && e.button === 0 && free(e)) grab(e.clientX, e.clientY); }, on);
  addEventListener("pointermove", (e) => { if (e.pointerType !== "touch" && (hand.held || area.contains(e.target as Node))) move(e.clientX, e.clientY); }, on);
  addEventListener("pointerup", drop, on); addEventListener("blur", drop, on);
  // Touch events go on while the page scrolls, pointer events do not
  area.addEventListener("touchstart", (e) => { if (free(e)) { grab(e.touches[0].clientX, e.touches[0].clientY); move(e.touches[0].clientX, e.touches[0].clientY); } }, on);
  area.addEventListener("touchmove", (e) => { if (hand.held) move(e.touches[0].clientX, e.touches[0].clientY); }, on);
  area.addEventListener("touchend", drop, on); area.addEventListener("touchcancel", drop, on);
  addEventListener("scroll", onScroll, on); document.addEventListener("visibilitychange", wake, on);
  const ro = new ResizeObserver(() => { size(); wake(); }); ro.observe(box);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }); io.observe(canvas);
  size();
  const show = () => { if (end.signal.aborted) return; paint(); if (!calm) surge = 0.1; wake(); onReady(); }; // one soft wave as it arrives
  if (src) { const im = new Image(); im.onload = () => { picture = im; show(); }; im.src = src; } else show();
  return () => { end.abort(); cancelAnimationFrame(raf); visible = false; ro.disconnect(); io.disconnect(); map.value?.dispose(); mesh.geometry.dispose(); mat.dispose(); renderer.dispose(); };
}
