import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

/** Stone with small colour changes and joints between the blocks, drawn from the position so no pictures are needed. */
function stone(color: string, block: [number, number], strength: number, roughness = 0.85) {
  const m = new THREE.MeshStandardMaterial({ color, roughness });
  m.onBeforeCompile = (s) => {
    s.uniforms.uB = { value: new THREE.Vector2(...block) }; s.uniforms.uK = { value: strength };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW; varying vec3 vWn;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvec4 wp=vec4(position,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nvW=(modelMatrix*wp).xyz; vWn=normal;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vW; varying vec3 vWn; uniform vec2 uB; uniform float uK;
      float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      vec3 an=abs(vWn); vec2 q=an.y>.7?vW.xz:(an.x>an.z?vW.zy:vW.xy); vec2 b=q/uB; float row=floor(b.y); b.x+=mod(row,2.)*.5; vec2 id=floor(b); vec2 e=min(fract(b),1.-fract(b))*uB;
      float fw=max(fwidth(q.x),fwidth(q.y)); float joint=(1.-smoothstep(.0,.012+fw,min(e.x,e.y)))*clamp(.03/fw,0.,1.);
      float grain=n2(q*3.)*.5+n2(q*11.)*.3+n2(q*37.)*.2; diffuseColor.rgb*=1.+uK*((h1(id)-.5)*.5+(grain-.5)*.8)-joint*uK*.9;`);
  };
  return m;
}
/** Points of a pointed Mughal arch, with small scallops when "cusps" is set. */
function arch(w: number, h: number, spring: number, cusps = 0) {
  const side: THREE.Vector2[] = [new THREE.Vector2(-w / 2, 0)], n = 40;
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t, y1 = spring + (h - spring) * 0.72, x = u * u * (-w / 2) + 2 * u * t * (-w * 0.47), y = u * u * spring + 2 * u * t * y1 + t * t * h, cut = cusps ? Math.abs(Math.sin(t * Math.PI * cusps)) * w * 0.045 * (1 - t * 0.4) : 0;
    side.push(new THREE.Vector2(x + cut * (1 - t * 0.7), y - cut * t));
  }
  return [...side, ...side.slice(0, -1).reverse().map((p) => new THREE.Vector2(-p.x, p.y))];
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

export function makeMasjid() {
  const root = new THREE.Group();
  const red = stone("#a9482f", [0.62, 0.3], 0.42), pale = stone("#d9a88a", [0.9, 0.4], 0.25), marble = stone("#e9dfca", [0.5, 0.34], 0.17, 0.55), floor = stone("#a8604a", [0.9, 0.9], 0.36, 0.9), inner = stone("#8a3d2a", [0.6, 0.3], 0.35), gold = new THREE.MeshStandardMaterial({ color: "#c08a2e", metalness: 0.85, roughness: 0.32 }), leaf = stone("#3d5226", [9, 9], 0.9, 1);
  const glow = new THREE.MeshBasicMaterial({ color: "#000" });
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const put = (m: THREE.Material, ...g: THREE.BufferGeometry[]) => parts.set(m, [...(parts.get(m) ?? []), ...g.map((x) => { const y = x.index ? x.toNonIndexed() : x; y.deleteAttribute("uv"); return y; })]);
  /** Outline of a rectangle, used for the pale inlay around every panel. */
  const frame = (x: number, y: number, w: number, h: number, z: number, t = 0.05, m: THREE.Material = pale) => put(m, box(w, t, 0.05, x, y + h / 2, z), box(w, t, 0.05, x, y - h / 2, z), box(t, h, 0.05, x - w / 2, y, z), box(t, h, 0.05, x + w / 2, y, z));
  const wall = (w: number, h: number, depth: number, x: number, z: number, holes: { x: number; pts: THREE.Vector2[] }[]) => {
    const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, h), new THREE.Vector2(-w / 2, h)]);
    // The arch starts a hair above the floor, so the wall stays one closed shape
    for (const o of holes) s.holes.push(new THREE.Path(o.pts.map((p) => new THREE.Vector2(p.x + o.x, Math.max(0.02, p.y)))));
    put(red, new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 4 }).translate(x, 0, z - depth));
  };
  const rim = (pts: THREE.Vector2[], x: number, z: number, t: number, m: THREE.Material = pale) => {
    const curve = new THREE.CurvePath<THREE.Vector3>(); const v = pts.slice(1, -1).map((p) => new THREE.Vector3(p.x, p.y, 0)); for (let i = 1; i < v.length; i++) curve.add(new THREE.LineCurve3(v[i - 1], v[i]));
    put(m, new THREE.TubeGeometry(curve, v.length * 2, t, 5).translate(x, 0, z));
  };
  const lathe = (pts: [number, number][], seg = 64) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(60), seg);
  const finial = (x: number, y: number, z: number, s: number) => {
    let at = y; for (const [r, k] of [[0.1, 1.2], [0.2, 0.9], [0.13, 0.9], [0.09, 1], [0.05, 1.3]] as const) { put(gold, new THREE.SphereGeometry(r * s, 14, 10).scale(1, k, 1).translate(x, at + r * s * k * 0.8, z)); at += r * s * k * 1.65; }
    put(gold, new THREE.ConeGeometry(0.035 * s, 0.5 * s, 8).translate(x, at + 0.2 * s, z));
  };
  const dome = (x: number, y: number, z: number, r: number) => {
    put(marble, lathe([[r * 0.93, 0], [r * 0.93, r * 0.16], [r * 0.95, r * 0.22], [r * 1.0, r * 0.62], [r * 0.965, r * 0.98], [r * 0.78, r * 1.37], [r * 0.5, r * 1.63], [r * 0.3, r * 1.75]], 72).translate(x, y, z));
    // Lotus petals on top: a cone with soft ridges
    const top = lathe([[r * 0.47, r * 1.6], [r * 0.42, r * 1.7], [r * 0.24, r * 1.83], [r * 0.11, r * 1.99], [r * 0.05, r * 2.1]], 96), p = top.getAttribute("position");
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.07 * Math.abs(Math.cos(a * 12)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } top.computeVertexNormals(); put(marble, top.translate(x, y, z));
    for (const [k, m] of [[0.05, red], [0.2, pale]] as const) put(m, new THREE.TorusGeometry(r * 0.955, r * 0.022, 8, 72).rotateX(Math.PI / 2).translate(x, y + r * k, z));
    finial(x, y + r * 2.02, z, r * 0.62);
  };
  const eight = (r1: number, r2: number, h: number, x: number, y: number, z: number) => new THREE.CylinderGeometry(r2, r1, h, 8).rotateY(Math.PI / 8).translate(x, y + h / 2, z);
  const minaret = (x: number, z: number, s: number, h: number) => {
    const c = Math.cos(Math.PI / 8);
    put(pale, eight(0.86 * s, 0.86 * s, 0.22, x, 0, z)); put(red, eight(0.72 * s, 0.62 * s, h, x, 0, z));
    for (let k = 1; k < 5; k++) put(red, eight(0.76 * s - k * 0.022 * s, 0.76 * s - k * 0.022 * s, 0.09, x, (h * k) / 5, z));
    for (let k = 0; k < 4; k++) for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, r = (0.7 - k * 0.02) * s * c + 0.02, y = h * (k / 5 + 0.115), g = new THREE.PlaneGeometry(0.34 * s, h * 0.13); put(pale, g.clone().translate(0, 0, r).rotateY(a).translate(x, y, z)); put(red, new THREE.PlaneGeometry(0.28 * s, h * 0.13 - 0.07).translate(0, 0, r + 0.012).rotateY(a).translate(x, y, z)); }
    put(red, eight(0.64 * s, 0.92 * s, 0.22 * s, x, h - 0.02, z)); put(pale, eight(0.94 * s, 0.94 * s, 0.06, x, h + 0.2 * s, z)); put(red, eight(0.86 * s, 0.86 * s, 0.2 * s, x, h + 0.24 * s, z));
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + Math.PI / 8; put(red, new THREE.CylinderGeometry(0.055 * s, 0.065 * s, 0.75 * s, 8).translate(x + Math.sin(a) * 0.55 * s, h + 0.75 * s, z + Math.cos(a) * 0.55 * s)); }
    put(red, eight(0.62 * s, 0.86 * s, 0.13 * s, x, h + 1.12 * s, z)); put(marble, lathe([[0.56 * s, 0], [0.6 * s, 0.2 * s], [0.5 * s, 0.5 * s], [0.22 * s, 0.72 * s], [0.04 * s, 0.86 * s]], 32).translate(x, h + 1.25 * s, z)); finial(x, h + 2.08 * s, z, 0.42 * s);
  };

  // Prayer hall: five scalloped arches on each side of the tall gateway
  const small = arch(1.04, 1.68, 0.95, 4), centres = [-2.98, -1.49, 0, 1.49, 2.98];
  for (const side of [-1, 1]) {
    const x = side * 6.2; wall(7.75, 3.65, 0.7, x, 0, centres.map((c) => ({ x: c, pts: small }))); put(red, box(7.75, 3.5, 0.3, x, 1.75, -5.6), box(7.75, 0.12, 5.6, x, 3.5, -2.9)); put(inner, box(7.7, 3.5, 0.1, x, 1.75, -2.6));
    for (const c of centres) { rim(small, x + c, 0.01, 0.035); frame(x + c, 1.12, 1.3, 2.16, 0.02); frame(x + c, 2.72, 1.24, 0.42, 0.02, 0.035); frame(x + c, 2.72, 1.04, 0.24, 0.02, 0.02); put(glow, new THREE.PlaneGeometry(0.98, 1.5).translate(x + c, 0.75, -2.52)); }
    for (const c of [-3.72, -2.235, -0.745, 0.745, 2.235, 3.72]) put(red, box(0.12, 3.6, 0.09, x + c, 1.8, 0.03));
    put(pale, box(7.75, 0.06, 0.1, x, 3.12, 0.03), box(7.75, 0.05, 0.1, x, 2.36, 0.03)); put(red, box(7.75, 0.14, 0.16, x, 3.58, 0.03));
    dome(side * 5.65, 3.75, -2.9, 1.86); put(red, new THREE.CylinderGeometry(1.8, 1.8, 0.5, 48).translate(side * 5.65, 3.6, -2.9));
    minaret(side * 10.85, 0.1, 1, 5.35); minaret(side * 9.45, -6.4, 0.86, 5.6);
    // Garden wall and trees beyond it
    const nv = new THREE.Vector3();
    put(red, box(30, 1.5, 0.4, side * 26.4, 0.75, -1.2)); put(pale, box(30, 0.05, 0.44, side * 26.4, 1.3, -1.2));
    for (let i = 0; i < 26; i++) { const a = Math.sin(i * 91.7) * 0.5 + 0.5, b = Math.sin(i * 47.3) * 0.5 + 0.5, g = new THREE.IcosahedronGeometry(0.9 + a * 0.9, 3), p = g.getAttribute("position"); for (let k = 0; k < p.count; k++) { const n = 1 + 0.13 * Math.sin(p.getX(k) * 7 + i) * Math.sin(p.getY(k) * 8) + 0.09 * Math.sin(p.getZ(k) * 13 + p.getX(k) * 9); p.setXYZ(k, p.getX(k) * n, p.getY(k) * n * 0.85, p.getZ(k) * n); } for (let k = 0; k < p.count; k++) nv.set(p.getX(k), p.getY(k) + 0.4, p.getZ(k)).normalize().toArray(g.getAttribute("normal").array, k * 3); put(leaf, g.translate(side * (13.4 + i * 0.95 + b), 1.4 + a * 1.1 * (1 - b * 0.4), -5 - b * 5)); }
  }
  // Gateway
  const big = arch(2.95, 4.45, 2.55, 0), door = arch(1.3, 1.95, 1.05, 4);
  wall(5.0, 5.75, 1.5, 0, 0.9, [{ x: 0, pts: big }]); wall(4.4, 5.5, 0.2, 0, -0.55, [{ x: 0, pts: door }]); put(inner, box(4.6, 5.4, 0.1, 0, 2.7, -2.4)); put(glow, new THREE.PlaneGeometry(1.4, 2).translate(0, 1, -2.3)); put(red, box(5, 0.2, 5, 0, 5.6, -1.7));
  rim(big, 0, 0.92, 0.05); rim(door, 0, -0.53, 0.05, marble); frame(0, 1.35, 2.1, 2.7, -0.52, 0.16, marble); frame(0, 2.75, 3.5, 5.1, 0.92, 0.09); frame(0, 2.85, 4.4, 5.35, 0.92, 0.05); frame(0, 2.85, 3.98, 5.22, 0.92, 0.035);
  // Flower inlay beside the arch and along the border
  const flower = (x: number, y: number, r: number) => { for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; put(marble, new THREE.CircleGeometry(r * 0.42, 10).scale(1, 0.55, 1).rotateZ(a).translate(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, 0.925)); } };
  for (const s of [-1, 1]) { flower(s * 1.28, 4.55, 0.24); flower(s * 0.78, 4.86, 0.17); flower(s * 1.42, 3.98, 0.14); for (let i = 0; i < 17; i++) flower(s * 1.99, 0.35 + i * 0.3, 0.085); for (const y of [0.9, 1.95, 3, 4.05, 5.05]) frame(s * 2.33, y, 0.2, 0.85, 0.92, 0.025); }
  for (let i = -5; i <= 5; i++) flower(i * 0.34, 5.13, 0.085);
  for (const s of [-1, 1]) { put(red, eight(0.28, 0.24, 6.35, s * 2.55, 0, 0.8), eight(0.27, 0.4, 0.14, s * 2.55, 6.3, 0.8)); put(pale, eight(0.41, 0.41, 0.05, s * 2.55, 6.44, 0.8)); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; put(red, new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6).translate(s * 2.55 + Math.sin(a) * 0.23, 6.68, 0.8 + Math.cos(a) * 0.23)); } put(red, eight(0.28, 0.36, 0.07, s * 2.55, 6.86, 0.8)); put(marble, lathe([[0.25, 0], [0.27, 0.1], [0.2, 0.26], [0.03, 0.4]], 24).translate(s * 2.55, 6.92, 0.8)); }
  dome(0, 5.25, -3.1, 2.2); put(red, new THREE.CylinderGeometry(2.1, 2.1, 1.9, 48).translate(0, 4.5, -3.1));
  // Steps, court and pool
  put(pale, box(23.4, 0.12, 1.5, 0, 0.02, 0.7)); put(floor, box(24.2, 0.06, 2.6, 0, 0.02, 1.1));
  const pool = { x: 6.4, z: 8.7, w: 5.6 }; for (const s of [-1, 1]) put(marble, box(pool.x + 0.5, 0.2, 0.25, (s * (pool.x + 0.5)) / 2, 0.06, pool.z - pool.w / 2), box(pool.x + 0.5, 0.2, 0.25, (s * (pool.x + 0.5)) / 2, 0.06, pool.z + pool.w / 2), box(0.25, 0.2, pool.w, s * (pool.x + 0.4), 0.06, pool.z));

  for (const [m, g] of parts) { const mesh = new THREE.Mesh(mergeGeometries(g), m); mesh.castShadow = mesh.receiveShadow = m !== glow; root.add(mesh); g.forEach((x) => x.dispose()); }
  // Row of pointed merlons along the roof
  const tooth = new THREE.Shape(); tooth.moveTo(-0.13, 0); tooth.lineTo(-0.13, 0.14); tooth.quadraticCurveTo(-0.15, 0.26, 0, 0.4); tooth.quadraticCurveTo(0.15, 0.26, 0.13, 0.14); tooth.lineTo(0.13, 0);
  const at: [number, number, number][] = []; for (const s of [-1, 1]) for (let i = 0; i < 25; i++) at.push([s * (2.62 + i * 0.31), 3.64, -0.05]); for (let i = -8; i <= 8; i++) at.push([i * 0.283, 5.74, 0.8]);
  const teeth = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(tooth, { depth: 0.12, bevelEnabled: false, curveSegments: 5 }), red, at.length); at.forEach((p, i) => teeth.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...p))); teeth.castShadow = true; root.add(teeth);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 260).rotateX(-Math.PI / 2), floor); ground.receiveShadow = true; ground.position.y = -0.01; root.add(ground);
  const water = new Reflector(new THREE.PlaneGeometry(pool.x * 2 + 0.6, pool.w), { textureWidth: 1024, textureHeight: 1024, color: 0x9fb4b8 }); water.rotation.x = -Math.PI / 2; water.position.set(0, 0.03, pool.z); root.add(water);
  return { root, glow, water };
}

type Key = [number, string];
const mixAt = (keys: Key[], p: number, out: THREE.Color) => { let i = 1; while (i < keys.length - 1 && keys[i][0] < p) i++; const [a, ca] = keys[i - 1], [b, cb] = keys[i]; return out.set(ca).lerp(new THREE.Color(cb), THREE.MathUtils.smoothstep(p, a, b)); };
const sky: Key[] = [[0, "#eeb68c"], [0.16, "#f1cfa8"], [0.34, "#93c1dc"], [0.54, "#8bbad8"], [0.66, "#eda765"], [0.76, "#5a3550"], [0.87, "#0b1122"], [1, "#0b1122"]];
const light: Key[] = [[0, "#ff9a52"], [0.18, "#ffc58c"], [0.34, "#fff3e0"], [0.54, "#fff0d8"], [0.66, "#ff9b4a"], [0.76, "#ff6a3a"], [0.8, "#8fa8e0"], [1, "#8fa8e0"]];
const step = THREE.MathUtils.smoothstep;

/** Shows the masjid. Scrolling through "section" moves the day on: sunrise, noon, sunset and night. "fixed" and "part" are for scripts/masjid-phone.mjs, which takes the pictures for phones: without sun, moon and stars, or only the outline. */
export function startMasjid(canvas: HTMLCanvasElement, section: HTMLElement, fixed?: number, part?: "back" | "mask") {
  const renderer = new THREE.WebGLRenderer({ canvas, failIfMajorPerformanceCaveat: true, antialias: true, powerPreference: "low-power", preserveDrawingBuffer: fixed !== undefined });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 1, 260), back = new THREE.Color(); scene.background = back; scene.fog = new THREE.Fog("#fff", 45, 170); scene.add(camera);
  const { root, glow, water } = makeMasjid(); scene.add(root);
  const sun = new THREE.DirectionalLight("#fff", 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 13, bottom: -13, near: 1, far: 110 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035; scene.add(sun, sun.target);
  const air = new THREE.HemisphereLight("#fff", "#a8604a", 1); scene.add(air);
  const lamps = [-8.6, -3.8, 0, 3.8, 8.6].map((x) => { const l = new THREE.PointLight("#ffb25e", 0, 16, 1.6); l.position.set(x, 0.9, x ? 3 : 4.2); scene.add(l); return l; });
  const up = [-5.65, 0, 5.65].map((x) => { const l = new THREE.PointLight("#ffd9a0", 0, 9, 1.4); l.position.set(x, x ? 4.6 : 6.6, x ? 0.4 : 0.6); scene.add(l); return l; });
  const flat = (c: string) => new THREE.MeshBasicMaterial({ color: c, fog: false, toneMapped: false, transparent: true });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 96), flat("#fff")), D = 200; camera.add(disc);
  const bite = new THREE.Shape(); bite.absarc(0, 0, 1, -1.9, 1.9, false); bite.absarc(-0.62, 0, 0.98, 1.3, -1.3, true); const moon = new THREE.Mesh(new THREE.ShapeGeometry(bite, 48), flat("#f3ead2")); camera.add(moon);
  const dots = new Float32Array(420 * 3); for (let i = 0; i < 420; i++) { dots[i * 3] = (Math.random() - 0.5) * 2; dots[i * 3 + 1] = Math.random(); }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(dots, 3)), new THREE.PointsMaterial({ color: "#fff", size: 1.6, sizeAttenuation: false, fog: false, toneMapped: false, transparent: true })); stars.frustumCulled = false; camera.add(stars);
  let w = 1, h = 1, now = fixed ?? 0, raf = 0, half = 1, visible = true; const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, horizon = 0.3;
  const size = () => {
    const b = canvas.parentElement!.getBoundingClientRect(); w = Math.max(1, b.width); h = Math.max(1, b.height); const a = w / h, wide = THREE.MathUtils.clamp(13.5 + (a - 0.46) * 15, 13.5, 28), tan = Math.tan(THREE.MathUtils.degToRad(14));
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(w, h, false); camera.aspect = a; camera.position.set(0, 2.3, Math.max(wide / a, 15.4) / 2 / tan);
    // The view is moved down instead of tilting the camera, so the minarets stay upright
    camera.setViewOffset(w, h, 0, -h * horizon, w, h); half = tan * D; camera.updateProjectionMatrix(); draw();
  };
  const draw = () => {
    const p = now, night = step(p, 0.72, 0.86), day = 1 - night, turn = THREE.MathUtils.lerp(0.12, Math.PI - 0.1, Math.min(1, p / 0.74));
    mixAt(sky, p, back); (scene.fog as THREE.Fog).color.copy(back); mixAt(light, p, sun.color);
    if (p < 0.77) { sun.position.set(-Math.sin(turn) * 16 - 6, Math.max(3.5, Math.sin(turn) * 40), -Math.cos(turn) * 40); sun.intensity = (2.2 + 1.5 * Math.sin(turn)) * (1 - step(p, 0.7, 0.77)); } else { sun.position.set(18, 26, 26); sun.intensity = 0.85 * step(p, 0.79, 0.9); }
    air.color.copy(back).lerp(new THREE.Color("#fff"), 0.45); air.intensity = 2.5 * day + 0.5 * night; renderer.toneMappingExposure = 1;
    lamps.forEach((l) => (l.intensity = 34 * night)); up.forEach((l) => (l.intensity = 13 * night)); glow.color.set("#ffb866").multiplyScalar(night * 0.9).add(new THREE.Color("#120805").multiplyScalar(day));
    // The sun starts behind the middle dome and leaves over the top of the screen
    const mid = horizon * 2 * half, r = Math.min(0.17, (0.3 * w) / h) * half * 1.15, rise = THREE.MathUtils.lerp(w < h ? -0.27 : 0.06, 1.5, step(p, -0.12, 0.56)); disc.scale.setScalar(r); disc.position.set(0, rise * half + mid, -D); disc.visible = p < 0.6; mixAt([[0, "#ef6a2c"], [0.14, "#f59a35"], [0.3, "#ffe08a"], [1, "#fff0b8"]], p, (disc.material as THREE.MeshBasicMaterial).color);
    const m = step(p, 0.78, 0.98); moon.scale.setScalar(r * 0.42); moon.rotation.z = -0.5; moon.position.set(half * (w / h) * 0.62, (w < h ? 0.08 + 0.12 * m : 0.12 + 0.42 * m) * half + mid, -D); (moon.material as THREE.MeshBasicMaterial).opacity = m; moon.visible = m > 0;
    stars.scale.set(half * (w / h), 2 * half, 1); stars.position.set(0, -half * 0.35 + mid, -D - 2); (stars.material as THREE.PointsMaterial).opacity = step(p, 0.8, 0.96) * 0.85; stars.visible = p > 0.8; water.visible = true;
    if (part) disc.visible = moon.visible = stars.visible = false; if (part === "mask") { back.set("#000"); scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: "#fff", fog: false, toneMapped: false }); }
    section.dataset.time = p > 0.71 ? "night" : "day"; renderer.render(scene, camera);
  };
  const goal = () => { if (fixed !== undefined) return fixed; const r = section.getBoundingClientRect(); return THREE.MathUtils.clamp(-r.top / Math.max(1, r.height - innerHeight), 0, 1); };
  // Draws only while the page scrolls, so a still page costs no battery
  const loop = () => { raf = 0; const g = goal(), d = g - now; now = calm || Math.abs(d) < 0.0006 ? g : now + d * 0.14; draw(); if (now !== goal() && visible) raf = requestAnimationFrame(loop); };
  const wake = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); };
  const ro = new ResizeObserver(size); ro.observe(canvas.parentElement!); const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake(); }); io.observe(canvas); addEventListener("scroll", wake, { passive: true });
  // The login pages show the last view, see GateBack in components/masjid.tsx. Saved on the tap, before the page jumps to the top
  const keep = () => { if (renderer.getContext().isContextLost()) return; draw(); try { sessionStorage.setItem("masjid", canvas.toDataURL("image/jpeg", 0.88)); } catch { /* storage is off or full: the sunrise picture is shown */ } };
  const tap = (e: MouseEvent) => { if ((e.target as Element).closest?.("a")) keep(); };
  addEventListener("click", tap, true); // Starts at sunrise and runs to where the page is, so nothing jumps when it is ready late
  addEventListener("pagehide", keep); size(); wake();
  return () => { removeEventListener("click", tap, true); removeEventListener("pagehide", keep); cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); removeEventListener("scroll", wake); scene.traverse((o) => { if (o instanceof THREE.Mesh || o instanceof THREE.Points) { o.geometry.dispose(); for (const m of [o.material].flat() as THREE.Material[]) m.dispose(); } }); water.dispose(); sun.shadow.map?.dispose(); renderer.dispose(); };
}
