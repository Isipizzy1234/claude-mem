// Low-poly "toy brick game" town for HyperFrames + three.js.
// Everything is built once; scenes move the camera and actors as a pure function of time.
import * as THREE from "./three.module.min.js";

export { THREE };

// deterministic random
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.85, metalness: 0, flatShading: true, ...o });
function box(w, h, d, color, o) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof color === "object" && color.isMaterial ? color : mat(color, o));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- sky + light presets
export const SKIES = {
  sunset: { top: "#e9c85e", bottom: "#fff6c4", fog: "#f3e7b0", sun: "#ffe6b0", sunI: 3.0, hemiSky: "#fff2d0", hemiGround: "#7a9a50", hemiI: 1.9, sunPos: [-45, 38, 55], exposure: 1.15 },
  day: { top: "#3d9bff", bottom: "#bfe4ff", fog: "#cfe8ff", sun: "#fff8ec", sunI: 3.0, hemiSky: "#dff0ff", hemiGround: "#6a9a4a", hemiI: 1.8, sunPos: [-35, 55, 45], exposure: 1.08 },
  night: { top: "#0b1030", bottom: "#2a3878", fog: "#1e2858", sun: "#9fb2ff", sunI: 0.6, hemiSky: "#5060a8", hemiGround: "#151530", hemiI: 0.9, sunPos: [20, 50, -30], exposure: 1.1 },
  storm: { top: "#5b6170", bottom: "#9aa0ad", fog: "#8b919e", sun: "#dfe6f0", sunI: 0.9, hemiSky: "#a8b0c0", hemiGround: "#3a4a3a", hemiI: 0.8, sunPos: [10, 60, 10], exposure: 1.0 },
};

function skyTexture(top, bottom) {
  const c = document.createElement("canvas");
  c.width = 4; c.height = 256;
  const g = c.getContext("2d");
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, top);
  grd.addColorStop(1, bottom);
  g.fillStyle = grd;
  g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function setupStage(canvas, W, H, skyName = "sunset") {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const sky = SKIES[skyName] || SKIES.sunset;
  renderer.toneMappingExposure = sky.exposure;
  const scene = new THREE.Scene();
  scene.background = skyTexture(sky.top, sky.bottom);
  scene.fog = new THREE.Fog(sky.fog, 60, 190);
  const hemi = new THREE.HemisphereLight(sky.hemiSky, sky.hemiGround, sky.hemiI);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(sky.sun, sky.sunI);
  sun.position.set(...sky.sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 260;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 600);
  if (skyName !== "night") scene.add(skyClouds(17));
  return { renderer, scene, camera, sun, hemi, sky };
}

export function skyClouds(seed = 17) {
  const r = rng(seed);
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, emissive: "#ffffff", emissiveIntensity: 0.25, flatShading: true, fog: false });
  for (let i = 0; i < 16; i++) {
    const c = new THREE.Group();
    const n = 4 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) {
      const p = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + r() * 4, 1), m);
      p.position.set(k * 5 - n * 2.5 + r() * 2, r() * 3, r() * 4);
      p.scale.y = 0.7;
      c.add(p);
    }
    c.position.set((r() - 0.5) * 360, 70 + r() * 40, -60 - r() * 300);
    g.add(c);
  }
  return g;
}

// ---------------------------------------------------------------- props
const HOUSE_COLORS = ["#f2e6cf", "#cfe3f0", "#f6d7c3", "#dfe8cf", "#f4efe6", "#e8d1e8", "#ffe7a8", "#c9d6e3"];
const ROOF_COLORS = ["#3f4a5e", "#7a3b2e", "#4d5a3a", "#5a4636", "#2f3a52"];
const TRIM = "#fbfaf5";

function sidingTexture(base) {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = base; g.fillRect(0, 0, 64, 256);
  g.fillStyle = "rgba(0,0,0,0.09)";
  for (let y = 0; y < 256; y += 16) g.fillRect(0, y + 13, 64, 3);
  g.fillStyle = "rgba(255,255,255,0.12)";
  for (let y = 0; y < 256; y += 16) g.fillRect(0, y, 64, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const sidingCache = {};
function sidingMat(color, w, h) {
  const key = color;
  if (!sidingCache[key]) sidingCache[key] = sidingTexture(color);
  const t = sidingCache[key].clone();
  t.needsUpdate = true;
  t.repeat.set(Math.max(1, w / 4), Math.max(1, h / 3));
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
}

function gableRoof(w, d, pitchH, color, over = 0.8, thick = 0.35) {
  // two sloped slabs with an overhang + a darker underside, like a real game asset
  const g = new THREE.Group();
  const half = w / 2 + over;
  const len = Math.hypot(half, pitchH);
  const ang = Math.atan2(pitchH, half);
  const top = mat(color, { rough: 0.8 });
  for (const side of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(len, thick, d + over * 2), top);
    slab.position.set(side * half / 2, pitchH / 2, 0);
    slab.rotation.z = -side * ang;
    slab.castShadow = slab.receiveShadow = true;
    g.add(slab);
  }
  // gable triangles
  const tri = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, pitchH - 0.2)]);
  const gm = mat(TRIM);
  for (const z of [-d / 2, d / 2 - 0.1]) {
    const gab = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.1, bevelEnabled: false }), gm);
    gab.position.z = z;
    gab.castShadow = true;
    g.add(gab);
  }
  return g;
}

function windowUnit(night, shutter) {
  const g = new THREE.Group();
  const frame = box(0.15, 1.9, 1.6, TRIM);
  g.add(frame);
  const glass = box(0.2, 1.55, 1.25, night ? mat("#ffd27a", { emissive: "#ffb347", emissiveIntensity: 1.3 }) : mat("#9fd1ee", { rough: 0.15, metalness: 0.1 }));
  glass.position.x = 0.03;
  g.add(glass);
  const bar = box(0.22, 1.55, 0.08, TRIM); bar.position.x = 0.05; g.add(bar);
  const bar2 = box(0.22, 0.08, 1.25, TRIM); bar2.position.x = 0.05; g.add(bar2);
  const sill = box(0.4, 0.12, 1.8, TRIM); sill.position.set(0.1, -1.0, 0); g.add(sill);
  if (shutter) for (const z of [-1.05, 1.05]) { const sh = box(0.12, 1.8, 0.5, shutter); sh.position.set(0.02, 0, z); g.add(sh); }
  return g;
}

export function house(r, o = {}) {
  const g = new THREE.Group();
  const w = o.w ?? 10 + r() * 3, d = o.d ?? 9 + r() * 3;
  const floors = r() > 0.45 ? 2 : 1;
  const h = floors * 3.6;
  const wall = o.color ?? HOUSE_COLORS[Math.floor(r() * HOUSE_COLORS.length)];
  const roofC = o.roof ?? ROOF_COLORS[Math.floor(r() * ROOF_COLORS.length)];
  const shutter = r() > 0.5 ? ["#3f4a5e", "#2f6b4a", "#7a3b2e", "#2f5aa0"][Math.floor(r() * 4)] : null;
  // foundation
  const base = box(w + 0.4, 0.6, d + 0.4, "#b9b4ab"); base.position.y = 0.3; g.add(base);
  // walls with siding (street side = +x)
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), sidingMat(wall, d, h));
  body.position.y = 0.6 + h / 2;
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  // corner trims
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) { const tr = box(0.3, h, 0.3, TRIM); tr.position.set(x, 0.6 + h / 2, z); g.add(tr); }
  const fascia = box(w + 0.3, 0.3, d + 0.3, TRIM); fascia.position.y = 0.6 + h; g.add(fascia);
  // roof: gable runs along z so the slope faces the street
  const roof = gableRoof(d, w, 2.6 + r(), roofC);
  roof.rotation.y = Math.PI / 2;
  roof.position.y = 0.75 + h;
  g.add(roof);
  // windows
  const cols = [-d * 0.3, d * 0.3];
  for (let f = 0; f < floors; f++) for (const zz of cols) {
    const win = windowUnit(o.night, shutter);
    win.position.set(w / 2 + 0.05, 0.6 + 1.9 + f * 3.6, zz);
    g.add(win);
    if (f === 0 && r() > 0.4) {
      const box2 = box(0.5, 0.4, 1.5, "#7a4a2a"); box2.position.set(w / 2 + 0.35, 0.6 + 0.75, zz); g.add(box2);
      for (let k = 0; k < 4; k++) { const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 0), mat(["#ff5a7a", "#ffd23f", "#ffffff", "#c070ff"][k])); fl.position.set(w / 2 + 0.4, 0.6 + 1.05, zz - 0.55 + k * 0.37); g.add(fl); }
    }
  }
  // door + steps + porch
  const doorC = ["#c0392b", "#2f5aa0", "#2f6b4a", "#5a3a24"][Math.floor(r() * 4)];
  const door = box(0.2, 2.4, 1.2, doorC); door.position.set(w / 2 + 0.08, 0.6 + 1.2, 0); g.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), mat("#e8c040", { metalness: 0.6, rough: 0.3 })); knob.position.set(w / 2 + 0.22, 0.6 + 1.2, 0.4); g.add(knob);
  for (let k = 0; k < 3; k++) { const st = box(0.6, 0.2, 2.2, "#d8d4cc"); st.position.set(w / 2 + 0.4 + k * 0.6, 0.5 - k * 0.2, 0); g.add(st); }
  if (r() > 0.35) {
    const pr = box(2.4, 0.25, 3.8, roofC); pr.position.set(w / 2 + 1.2, 0.6 + 3.0, 0); g.add(pr);
    for (const z of [-1.6, 1.6]) { const col = box(0.25, 2.5, 0.25, TRIM); col.position.set(w / 2 + 2.2, 0.6 + 1.6, z); g.add(col); }
  }
  // garage on some houses
  if (r() > 0.6) {
    const gw = 5, gd = 5.5, gh = 3.2;
    const gar = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, gd), sidingMat(wall, gd, gh));
    gar.position.set(w / 2 - gw / 2 + 0.5, gh / 2, d / 2 + gd / 2);
    gar.castShadow = gar.receiveShadow = true; g.add(gar);
    const gdoor = box(0.15, 2.5, 4, "#f4f1ea"); gdoor.position.set(w / 2 + 0.55, 1.25, d / 2 + gd / 2); g.add(gdoor);
    for (let k = 0; k < 4; k++) { const ln = box(0.18, 0.06, 4, "#cfcac0"); ln.position.set(w / 2 + 0.6, 0.4 + k * 0.6, d / 2 + gd / 2); g.add(ln); }
    const gr = box(gw + 0.6, 0.3, gd + 0.6, roofC); gr.position.set(w / 2 - gw / 2 + 0.5, gh + 0.15, d / 2 + gd / 2); g.add(gr);
  }
  // front yard: hedge + mailbox
  if (r() > 0.4) { const hedge = rboxLazy(1.2, 1.1, d * 0.6, 0.4, "#3f9a35"); hedge.position.set(w / 2 + 3.2, 0.55, -d * 0.2 - 1.5); g.add(hedge); }
  const mb = new THREE.Group();
  const post = box(0.15, 1.2, 0.15, "#5a3a24"); post.position.y = 0.6; mb.add(post);
  const boxm = rboxLazy(0.5, 0.45, 0.8, 0.18, ["#2f6fdb", "#2fae5a", "#d9372b"][Math.floor(r() * 3)]); boxm.position.y = 1.3; mb.add(boxm);
  mb.position.set(w / 2 + 5.4, 0, d * 0.35); g.add(mb);
  return g;
}
// rounded boxes are defined further down; resolve lazily
function rboxLazy(...a) { return rbox(...a); }

export function tree(r, o = {}) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 3, 6), mat("#6b4a2e"));
  trunk.position.y = 1.5;
  trunk.castShadow = true;
  g.add(trunk);
  const leaf = mat(o.color ?? (r() > 0.5 ? "#5fbf3f" : "#4caf3a"));
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4 + r() * 0.6, 1), leaf);
    s.position.set((r() - 0.5) * 2, 4 + r() * 1.5, (r() - 0.5) * 2);
    s.castShadow = s.receiveShadow = true;
    g.add(s);
  }
  return g;
}

export function lamp(o = {}) {
  const g = new THREE.Group();
  const pole = box(0.25, 6, 0.25, "#2a2a30");
  pole.position.y = 3;
  g.add(pole);
  const arm = box(1.6, 0.2, 0.25, "#2a2a30");
  arm.position.set(-0.7, 6, 0);
  g.add(arm);
  const head = box(0.7, 0.35, 0.5, o.night ? mat("#fff2c0", { emissive: "#ffd27a", emissiveIntensity: 2 }) : "#3a3a40");
  head.position.set(-1.4, 5.85, 0);
  g.add(head);
  if (o.night) {
    const l = new THREE.PointLight("#ffcf7a", 18, 14, 1.6);
    l.position.set(-1.4, 5.4, 0);
    g.add(l);
  }
  return g;
}

const CAR_COLORS = ["#d9372b", "#2f6fdb", "#2fae5a", "#f2c12e", "#7a4fd0", "#e8742b", "#4a4f5c"];
export function car(r, o = {}) {
  const g = new THREE.Group();
  const c = o.color ?? CAR_COLORS[Math.floor(r() * CAR_COLORS.length)];
  const body = box(2, 1, 4.2, c, { rough: 0.45 });
  body.position.y = 0.9;
  g.add(body);
  const top = box(1.8, 0.8, 2.2, c, { rough: 0.45 });
  top.position.set(0, 1.75, -0.2);
  g.add(top);
  const glass = box(1.82, 0.55, 2.0, "#1c2030", { rough: 0.2 });
  glass.position.set(0, 1.75, -0.2);
  glass.scale.set(1.01, 1, 0.9);
  g.add(glass);
  for (const [x, z] of [[-1, 1.3], [1, 1.3], [-1, -1.3], [1, -1.3]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.35, 10), mat("#1a1a1f"));
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.45, z);
    g.add(w);
  }
  const hl = mat("#fff6d0", { emissive: "#fff2b0", emissiveIntensity: o.night ? 2 : 0.4 });
  for (const x of [-0.65, 0.65]) {
    const h = box(0.4, 0.25, 0.1, hl);
    h.position.set(x, 0.95, 2.12);
    g.add(h);
    const t = box(0.4, 0.22, 0.1, mat("#ff3030", { emissive: "#ff2020", emissiveIntensity: 1 }));
    t.position.set(x, 0.95, -2.12);
    g.add(t);
  }
  return g;
}

// rounded box: a segmented box whose vertices are pushed onto a rounded shell
function roundedBoxGeometry(w, h, d, rad, seg = 4) {
  const g = new THREE.BoxGeometry(w, h, d, seg * 2, seg * 2, seg * 2);
  const p = g.attributes.position, v = new THREE.Vector3(), inner = new THREE.Vector3(w / 2 - rad, h / 2 - rad, d / 2 - rad);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const c = new THREE.Vector3(Math.max(-inner.x, Math.min(inner.x, v.x)), Math.max(-inner.y, Math.min(inner.y, v.y)), Math.max(-inner.z, Math.min(inner.z, v.z)));
    const n = v.clone().sub(c);
    if (n.lengthSq() > 1e-9) { n.normalize().multiplyScalar(rad); v.copy(c).add(n); }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const smat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.7, metalness: 0, ...o });
function rbox(w, h, d, rad, color, o) {
  const m = new THREE.Mesh(roundedBoxGeometry(w, h, d, rad), typeof color === "object" && color.isMaterial ? color : smat(color, o));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- avatar (blocky figure)
/** real-life skin tones, light to dark */
export const SKINS = ["#f3cfb3", "#e8b98a", "#d9a066", "#c68642", "#a8693d", "#8d5524", "#6b3e1f", "#4a2a17"];

function faceTexture(expr = "neutral", skin = SKINS[0]) {
  // Toy-figure decal faces: thick dark features, eyebrows, white eye glints, blush.
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = skin; g.fillRect(0, 0, 512, 512);
  const ink = "#1b1a26";
  g.fillStyle = ink; g.strokeStyle = ink; g.lineCap = "round"; g.lineJoin = "round";
  const L = 190, R = 322, EY = 226;
  const eye = (x, y, rx = 26, ry = 38) => { g.fillStyle = ink; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x + 8, y - 14, 9, 0, 7); g.fill(); g.fillStyle = ink; };
  const brow = (x, y, tilt, w = 58, th = 16) => { g.lineWidth = th; g.beginPath(); g.moveTo(x - w / 2, y + tilt); g.lineTo(x + w / 2, y - tilt); g.stroke(); };
  const blush = () => { g.fillStyle = "rgba(255,110,120,0.35)"; g.beginPath(); g.ellipse(L - 40, 300, 34, 20, 0, 0, 7); g.ellipse(R + 40, 300, 34, 20, 0, 0, 7); g.fill(); g.fillStyle = ink; };
  const closedEye = (x, y, up = true) => { g.lineWidth = 16; g.beginPath(); up ? g.arc(x, y + 14, 26, 1.15 * Math.PI, 1.85 * Math.PI) : g.arc(x, y - 18, 26, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); };
  const sweat = () => { g.fillStyle = "#7fd0ff"; g.strokeStyle = ink; g.lineWidth = 6; g.beginPath(); g.moveTo(400, 120); g.quadraticCurveTo(440, 190, 400, 205); g.quadraticCurveTo(362, 190, 400, 120); g.fill(); g.stroke(); g.fillStyle = ink; };
  const tears = () => { g.fillStyle = "#7fd0ff"; g.fillRect(L - 14, EY + 30, 28, 170); g.fillRect(R - 14, EY + 30, 28, 170); g.fillStyle = ink; };
  switch (expr) {
    case "blink": closedEye(L, EY, false); closedEye(R, EY, false); brow(L, 150, 0); brow(R, 150, 0); g.lineWidth = 14; g.beginPath(); g.arc(256, 300, 58, 0.18 * Math.PI, 0.82 * Math.PI); g.stroke(); break;
    case "happy": eye(L, EY); eye(R, EY); brow(L, 148, -4); brow(R, 148, 4); blush(); g.lineWidth = 16; g.beginPath(); g.arc(256, 292, 70, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); break;
    case "grin": case "laugh":
      if (expr === "laugh") { closedEye(L, EY); closedEye(R, EY); } else { eye(L, EY); eye(R, EY); }
      brow(L, 140, -6); brow(R, 140, 6); blush();
      g.beginPath(); g.moveTo(170, 310); g.lineTo(342, 310); g.quadraticCurveTo(338, 420, 256, 424); g.quadraticCurveTo(174, 420, 170, 310); g.fill();
      g.fillStyle = "#fff"; g.beginPath(); g.moveTo(186, 316); g.lineTo(326, 316); g.lineTo(320, 346); g.lineTo(192, 346); g.fill();
      g.fillStyle = "#ff7a88"; g.beginPath(); g.ellipse(256, 396, 44, 20, 0, 0, 7); g.fill(); g.fillStyle = ink; break;
    case "smirk": eye(L, EY + 6, 24, 30); eye(R, EY, 26, 36); brow(L, 160, -10); brow(R, 136, 8); g.lineWidth = 16; g.beginPath(); g.moveTo(200, 330); g.quadraticCurveTo(280, 352, 330, 296); g.stroke(); break;
    case "wink": closedEye(L, EY); eye(R, EY); brow(L, 150, -4); brow(R, 140, 6); blush(); g.lineWidth = 16; g.beginPath(); g.arc(256, 292, 70, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke(); break;
    case "shock": case "panic":
      g.fillStyle = "#fff"; g.lineWidth = 12; g.beginPath(); g.arc(L, EY, 44, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.arc(R, EY, 44, 0, 7); g.fill(); g.stroke();
      g.fillStyle = ink; g.beginPath(); g.arc(L, EY, 14, 0, 7); g.arc(R, EY, 14, 0, 7); g.fill();
      brow(L, 128, -8); brow(R, 128, 8);
      g.beginPath(); g.ellipse(256, 370, 40, 54, 0, 0, 7); g.fill(); g.fillStyle = "#ff7a88"; g.beginPath(); g.ellipse(256, 400, 24, 16, 0, 0, 7); g.fill(); g.fillStyle = ink;
      if (expr === "panic") sweat(); break;
    case "worried": eye(L, EY + 6, 22, 30); eye(R, EY + 6, 22, 30); brow(L, 158, 14); brow(R, 158, -14); sweat(); g.lineWidth = 14; g.beginPath(); g.moveTo(196, 340); g.quadraticCurveTo(226, 318, 256, 340); g.quadraticCurveTo(286, 362, 316, 340); g.stroke(); break;
    case "sad": case "cry":
      eye(L, EY + 8, 24, 32); eye(R, EY + 8, 24, 32); brow(L, 160, 16); brow(R, 160, -16);
      g.lineWidth = 16; g.beginPath(); g.arc(256, 400, 64, 1.18 * Math.PI, 1.82 * Math.PI); g.stroke();
      if (expr === "cry") tears(); break;
    case "angry": eye(L, EY + 8, 24, 30); eye(R, EY + 8, 24, 30); brow(L, 172, -20, 70, 20); brow(R, 172, 20, 70, 20); g.lineWidth = 16; g.beginPath(); g.moveTo(206, 360); g.quadraticCurveTo(256, 336, 306, 360); g.stroke(); break;
    case "talk": eye(L, EY); eye(R, EY); brow(L, 146, -4); brow(R, 146, 4); g.beginPath(); g.ellipse(256, 340, 50, 30, 0, 0, 7); g.fill(); break;
    default: eye(L, EY); eye(R, EY); brow(L, 150, 0); brow(R, 150, 0); g.lineWidth = 15; g.beginPath(); g.arc(256, 288, 56, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Blocky avatar, ~5 units tall, feet at y=0, facing +z.
 * look: { skin, shirt, pants, hair, hat: "cap"|"hardhat"|null, vest }
 * returns { group, parts, setFace(expr) }
 */
export function avatar(look = {}) {
  const L = { skin: SKINS[0], shirt: "#2f6fdb", pants: "#2a2f45", hair: "#4a2e1c", ...look };
  const g = new THREE.Group();
  const legL = new THREE.Group(), legR = new THREE.Group(), armL = new THREE.Group(), armR = new THREE.Group();
  const leg = () => { const m = rbox(0.95, 2, 1, 0.3, L.pants); m.position.y = -1; const shoe = rbox(0.98, 0.35, 1.08, 0.15, L.shoes || "#2a2a35"); shoe.position.set(0, -1.85, 0.05); const g2 = new THREE.Group(); g2.add(m, shoe); return g2; };
  legL.add(leg()); legR.add(leg());
  legL.position.set(-0.5, 2, 0); legR.position.set(0.5, 2, 0);
  const torso = rbox(2, 2, 1, 0.32, L.shirt);
  torso.position.y = 3;
  if (L.vest) { const v = rbox(2.06, 0.3, 1.06, 0.12, "#f4f4f4"); v.position.y = 2.7; g.add(v); }
  const arm = (side) => { const m = rbox(0.95, 1.5, 1, 0.3, L.sleeves === false ? L.skin : L.shirt); m.position.y = -0.75; const h = rbox(0.9, 0.75, 0.95, 0.3, L.skin); h.position.y = -1.6; const a = new THREE.Group(); a.add(m, h); return a; };
  armL.add(arm(-1)); armR.add(arm(1));
  armL.position.set(-1.5, 4, 0); armR.position.set(1.5, 4, 0);
  const head = new THREE.Group();
  const faceMats = {};
  const skinMat = smat(L.skin);
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTexture("neutral", L.skin), roughness: 0.8 });
  const headMesh = new THREE.Mesh(roundedBoxGeometry(1.3, 1.25, 1.25, 0.42, 5), [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat]);
  headMesh.castShadow = true;
  head.add(headMesh);
  if (L.hair && !L.hat) { const hair = rbox(1.38, 0.5, 1.36, 0.22, L.hair); hair.position.set(0, 0.5, -0.03); head.add(hair); const back = rbox(1.36, 0.9, 0.35, 0.15, L.hair); back.position.set(0, 0.15, -0.5); head.add(back); }
  if (L.longHair) { const lh = rbox(1.4, 1.7, 0.4, 0.18, L.hair); lh.position.set(0, -0.2, -0.65); head.add(lh); }
  if (L.hat === "cap") { const cap = rbox(1.4, 0.45, 1.4, 0.2, L.hatColor || "#d9372b"); cap.position.y = 0.6; const brim = rbox(1.2, 0.12, 0.6, 0.05, L.hatColor || "#d9372b"); brim.position.set(0, 0.45, 0.9); head.add(cap, brim); }
  if (L.hat === "hardhat") { const hh = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat("#f2c12e", { rough: 0.4 })); hh.position.y = 0.5; const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 16), mat("#f2c12e")); brim.position.y = 0.5; head.add(hh, brim); }
  head.position.y = 4.68;
  g.add(legL, legR, torso, armL, armR, head);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  let current = "neutral";
  faceMats.neutral = faceMat.map;
  const av = { group: g, parts: { legL, legR, armL, armR, head, torso }, size: 1, baseFace: "neutral", setFace: null };
  av.setFace = (expr) => {
    if (expr === "smug") expr = "smirk";
    if (expr === current) return;
    if (!faceMats[expr]) faceMats[expr] = faceTexture(expr, L.skin);
    faceMat.map = faceMats[expr];
    current = expr;
  };
  return av;
}

// walk cycle as a pure function of time (kept for simple uses)
export function pose(av, t, { walk = 0, wave = 0, armsUp = 0 } = {}) {
  animate(av, t, { walk, gesture: wave ? "wave" : armsUp ? "armsUp" : null, idle: 0, blink: false });
}

const clamp01 = (k) => Math.max(0, Math.min(1, k));
const smooth = (k) => { k = clamp01(k); return k * k * (3 - 2 * k); };
/** elastic pop 0 -> 1 with overshoot */
export function popScale(k) {
  if (k <= 0) return 0;
  if (k >= 1) return 1;
  return Math.pow(2, -10 * k) * Math.sin((k * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
}

/**
 * Makes an avatar look alive. Pure function of t.
 * o = { seed, walk, idle (0..1 sway), face (base expression), talk (bool: mouth flaps + hand gestures),
 *       gesture: null|"wave"|"armsUp"|"point"|"shrug"|"wipe"|"flinch"|"cross"|"hop"|"present"|"lookUp",
 *       gk (0..1 gesture blend), lookYaw, lookUp, blink (default true) }
 */
export function animate(av, t, o = {}) {
  const P = av.parts;
  const seed = o.seed ?? 1;
  const ph = ((seed * 0.6180339) % 1) * Math.PI * 2;
  const walk = o.walk ?? 0, idle = o.idle ?? 1, gk = o.gk ?? 1;
  const g = o.gesture;
  // reset
  for (const q of [P.armL, P.armR, P.legL, P.legR]) q.rotation.set(0, 0, 0);
  P.torso.rotation.set(0, 0, 0);
  // breathing + idle weight shift
  const br = Math.sin(t * 2.4 + ph);
  P.torso.scale.set(1 + br * 0.018, 1 + br * 0.035, 1 + br * 0.018);
  const sway = Math.sin(t * 1.1 + ph) * 0.04 * idle;
  P.torso.rotation.z = sway;
  let headY = 4.68 + br * 0.05;
  let bodyY = 0, squash = 1;
  // arms hang slightly out and swing with breath
  P.armL.rotation.z = -0.08 - br * 0.03;
  P.armR.rotation.z = 0.08 + br * 0.03;
  // walking
  if (walk) {
    const s = Math.sin(t * 9 + ph) * 0.65 * walk;
    P.legL.rotation.x = s; P.legR.rotation.x = -s;
    P.armL.rotation.x = -s; P.armR.rotation.x = s;
    bodyY += Math.abs(Math.sin(t * 9 + ph)) * 0.18 * walk;
  }
  // talking hands
  if (o.talk && !g) {
    const a = Math.sin(t * 4.3 + ph), b = Math.sin(t * 3.1 + ph * 2);
    P.armR.rotation.x = -0.55 - 0.35 * (a * 0.5 + 0.5);
    P.armR.rotation.z = 0.25 + 0.15 * b;
    P.armL.rotation.x = -0.25 - 0.25 * (b * 0.5 + 0.5);
    P.armL.rotation.z = -0.2;
    headY += Math.abs(a) * 0.04;
  }
  // head look-around
  let yaw = (o.lookYaw ?? 0) + Math.sin(t * 0.63 + ph) * 0.28 * idle + Math.sin(t * 1.7 + ph) * 0.06 * idle;
  let pitch = -(o.lookUp ?? 0) * 0.55 + Math.sin(t * 1.3 + ph) * 0.05 * idle;
  let roll = Math.sin(t * 0.9 + ph) * 0.07 * idle;
  const mix = (cur, v) => cur + (v - cur) * gk;
  switch (g) {
    case "wave":
      P.armR.rotation.z = mix(P.armR.rotation.z, Math.PI * 0.85 + Math.sin(t * 10) * 0.3);
      break;
    case "armsUp": {
      const shake = Math.sin(t * 14) * 0.15;
      P.armL.rotation.z = mix(P.armL.rotation.z, -Math.PI * 0.85 - shake);
      P.armR.rotation.z = mix(P.armR.rotation.z, Math.PI * 0.85 + shake);
      bodyY += Math.abs(Math.sin(t * 7)) * 0.35 * gk; break;
    }
    case "hop":
      bodyY += Math.abs(Math.sin(t * 6 + ph)) * 0.9 * gk;
      P.armL.rotation.z = mix(P.armL.rotation.z, -1.2); P.armR.rotation.z = mix(P.armR.rotation.z, 1.2);
      break;
    case "point":
      P.armR.rotation.x = mix(P.armR.rotation.x, -1.5 + Math.sin(t * 6) * 0.08);
      break;
    case "present":
      P.armR.rotation.x = mix(P.armR.rotation.x, -1.0 + Math.sin(t * 3 + ph) * 0.12); P.armR.rotation.z = mix(P.armR.rotation.z, 0.32);
      P.armL.rotation.x = mix(P.armL.rotation.x, -0.35); P.armL.rotation.z = mix(P.armL.rotation.z, -0.12);
      break;
    case "shrug": {
      const k = 0.5 + 0.5 * Math.sin(t * 3 + ph);
      P.armL.rotation.x = mix(P.armL.rotation.x, -0.9); P.armL.rotation.z = mix(P.armL.rotation.z, -0.9 - k * 0.3);
      P.armR.rotation.x = mix(P.armR.rotation.x, -0.9); P.armR.rotation.z = mix(P.armR.rotation.z, 0.9 + k * 0.3);
      headY += 0.1 * k * gk; roll += 0.15 * gk; break;
    }
    case "wipe":
      // hand across the forehead
      P.armR.rotation.x = mix(P.armR.rotation.x, -2.6); P.armR.rotation.z = mix(P.armR.rotation.z, -0.55 + Math.sin(t * 5) * 0.35);
      pitch += 0.12 * gk; break;
    case "flinch":
      squash = 1 - 0.08 * gk;
      P.armL.rotation.x = mix(P.armL.rotation.x, -2.4); P.armL.rotation.z = mix(P.armL.rotation.z, 0.5);
      P.armR.rotation.x = mix(P.armR.rotation.x, -2.4); P.armR.rotation.z = mix(P.armR.rotation.z, -0.5);
      headY -= 0.2 * gk; pitch -= 0.25 * gk; bodyY += Math.sin(t * 40) * 0.03 * gk; break;
    case "cross":
      P.armL.rotation.x = mix(P.armL.rotation.x, -1.35); P.armL.rotation.y = 0.9 * gk; P.armL.rotation.z = mix(P.armL.rotation.z, 0.7);
      P.armR.rotation.x = mix(P.armR.rotation.x, -1.35); P.armR.rotation.y = -0.9 * gk; P.armR.rotation.z = mix(P.armR.rotation.z, -0.7);
      break;
    case "lookUp":
      pitch = mix(pitch, -0.6); yaw *= 1 - gk * 0.7;
      break;
  }
  P.head.position.y = headY;
  P.head.rotation.set(pitch, yaw, roll);
  av.group.position.y = (o.baseY ?? 0.25) + bodyY;
  av.group.scale.set(av.size * (2 - squash) ** 0.5, av.size * squash, av.size * (2 - squash) ** 0.5);
  // face: base expression, mouth flaps when talking, automatic blinks
  let face = o.face ?? av.baseFace ?? "neutral";
  if (o.talk && Math.sin(t * 17 + ph) > 0.1 && !["shock", "panic", "grin", "laugh", "cry"].includes(face)) face = "talk";
  const blinkOk = o.blink !== false && !["laugh", "blink", "wink", "cry"].includes(face);
  if (blinkOk) {
    const period = 2.6 + ((seed * 7.31) % 1.7);
    const bp = (t + ph) % period;
    if (bp < 0.12 || (seed % 3 === 0 && bp > 0.3 && bp < 0.42)) face = "blink";
  }
  av.setFace(face);
}

// ---------------------------------------------------------------- rain cloud over a head
/**
 * returns { group, update(t, { age, size, ground, lightning }) -> flash 0..1 }
 * The group sits at the cloud's world position (unscaled). `ground` is the distance down to the street.
 */
export function rainCloud(seed = 3) {
  const r = rng(seed);
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const dark = mat("#596071", { rough: 1 }), light = mat("#8e95a6", { rough: 1 });
  for (let i = 0; i < 9; i++) {
    const top = i >= 6;
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(top ? 0.6 + r() * 0.25 : 0.75 + r() * 0.35, 1), top ? light : dark);
    p.position.set(top ? (r() - 0.5) * 1.6 : (i - 2.5) * 0.48 + (r() - 0.5) * 0.2, top ? 0.45 + r() * 0.2 : (r() - 0.5) * 0.2, (r() - 0.5) * 0.9);
    p.castShadow = true;
    body.add(p);
  }
  // grumpy little eyes on the cloud (pure toy look)
  const eyeM = new THREE.MeshBasicMaterial({ color: "#1b1a26" });
  for (const x of [-0.35, 0.35]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.08), eyeM);
    e.position.set(x * 1.3, 0.05, 1.32);
    e.rotation.z = x > 0 ? 0.35 : -0.35;
    body.add(e);
  }
  const drops = [];
  const dm = new THREE.MeshBasicMaterial({ color: "#8fd3ff", transparent: true, opacity: 0.9 });
  for (let i = 0; i < 44; i++) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), dm);
    d.userData = { x: (r() - 0.5) * 2.4, z: (r() - 0.5) * 1.1, ph: r(), sp: 1.4 + r() * 0.5 };
    g.add(d);
    drops.push(d);
  }
  const rings = [];
  for (let i = 0; i < 12; i++) {
    const m = new THREE.MeshBasicMaterial({ color: "#d8f1ff", transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.24, 18), m);
    ring.rotation.x = -Math.PI / 2;
    ring.userData = { x: (r() - 0.5) * 2.4, z: (r() - 0.5) * 1.4, ph: r() };
    g.add(ring);
    rings.push(ring);
  }
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshStandardMaterial({ color: "#4f9ad6", transparent: true, opacity: 0.6, roughness: 0.05, metalness: 0.3, depthWrite: false }));
  puddle.rotation.x = -Math.PI / 2;
  g.add(puddle);
  const puffs = [];
  const pm = new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, opacity: 1, roughness: 1, flatShading: true });
  for (let i = 0; i < 10; i++) {
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), pm);
    const a = (i / 10) * Math.PI * 2;
    p.userData = { dx: Math.cos(a), dz: Math.sin(a) * 0.6, dy: (r() - 0.3) * 0.6 };
    g.add(p);
    puffs.push(p);
  }
  // lightning bolt: zig-zag of glowing slabs
  const bolt = new THREE.Group();
  const bm = new THREE.MeshBasicMaterial({ color: "#fff6a8" });
  const pts = [[0, 0], [0.35, -0.7], [-0.15, -1.1], [0.3, -1.9], [-0.1, -2.3], [0.2, -3.2]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.26, len, 0.26), bm);
    seg.position.set((x1 + x2) / 2, (y1 + y2) / 2 - 0.3, 1.2);
    seg.rotation.z = Math.atan2(x2 - x1, y1 - y2) * -1;
    bolt.add(seg);
  }
  g.add(bolt);
  const update = (t, o = {}) => {
    const age = o.age ?? 99, size = o.size ?? 0.6, ground = o.ground ?? 6;
    const pop = popScale(clamp01(age / 0.55));
    g.visible = age > 0;
    body.scale.setScalar(size * pop);
    body.rotation.z = Math.sin(t * 1.7 + seed) * 0.05;
    const raining = age > 0.3;
    for (const d of drops) {
      const k = (t * d.userData.sp + d.userData.ph) % 1;
      d.position.set(d.userData.x * size, -0.3 - k * ground, d.userData.z * size);
      d.visible = raining && k < 0.97;
    }
    for (const ring of rings) {
      const k = (t * 1.8 + ring.userData.ph) % 1;
      ring.position.set(ring.userData.x * size * 1.1, -ground + 0.04, ring.userData.z * size * 1.1);
      ring.scale.setScalar(0.3 + k * 1.6);
      ring.material.opacity = 0.85 * (1 - k);
      ring.visible = raining;
    }
    const pk = smooth((age - 0.3) / 4);
    puddle.visible = pk > 0.01;
    puddle.position.y = -ground + 0.02;
    puddle.scale.setScalar(size * (0.3 + pk * 2.4));
    const fk = clamp01(age / 0.6);
    pm.opacity = 1 - fk;
    for (const p of puffs) {
      p.visible = age > 0 && fk < 1;
      const d = (0.4 + fk * 2.0) * size * 1.6;
      p.position.set(p.userData.dx * d, p.userData.dy * fk, p.userData.dz * d);
      p.scale.setScalar((1 - fk) * size * 2 + 0.05);
    }
    let flash = 0;
    if (o.flash) {
      flash = o.flash;
      bolt.scale.setScalar(size * 1.6);
      bolt.position.set(0.5 * size, -0.1, 0);
    }
    bolt.visible = flash > 0;
    return flash;
  };
  update(0, { age: -1 });
  return { group: g, update };
}

// ---------------------------------------------------------------- floating label over a head
/**
 * A glowing pill sign that always faces the camera. draw(text, color) redraws only when changed.
 * returns { sprite, set(text, color, glow) }
 */
export function headTag(o = {}) {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 256;
  const g = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sm = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false });
  const sprite = new THREE.Sprite(sm);
  sprite.scale.set(o.w ?? 4.2, (o.w ?? 4.2) / 4, 1);
  sprite.renderOrder = 10;
  let last = "";
  const set = (text, color = "#3dff7a", glow = 1) => {
    const key = text + color + glow.toFixed(2);
    if (key === last) return;
    last = key;
    g.clearRect(0, 0, 1024, 256);
    g.font = "900 150px Montserrat, Arial Black, sans-serif";
    const w = Math.min(1000, g.measureText(text).width + 120);
    const x0 = 512 - w / 2;
    g.fillStyle = "rgba(10,14,24,0.82)";
    g.beginPath(); g.roundRect(x0, 28, w, 200, 100); g.fill();
    g.lineWidth = 10; g.strokeStyle = color; g.globalAlpha = 0.5 + 0.5 * glow; g.stroke(); g.globalAlpha = 1;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.shadowColor = color; g.shadowBlur = 30 * glow;
    g.fillStyle = color; g.fillText(text, 512, 134);
    g.shadowBlur = 0;
    g.fillStyle = "rgba(255,255,255,0.55)"; g.fillText(text, 512, 130);
    g.fillStyle = color; g.globalAlpha = 0.6; g.fillText(text, 512, 134); g.globalAlpha = 1;
    tex.needsUpdate = true;
  };
  return { sprite, set };
}

/** gold coins bursting up and falling, pure function of age (seconds) */
export function coinBurst(seed = 5, n = 18) {
  const r = rng(seed);
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: "#ffcf3a", metalness: 0.7, roughness: 0.25, emissive: "#a86d00", emissiveIntensity: 0.35 });
  const coins = [];
  for (let i = 0; i < n; i++) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.07, 16), m);
    c.userData = { vx: (r() - 0.5) * 5, vz: (r() - 0.5) * 3, vy: 6 + r() * 5, spin: 4 + r() * 8, delay: r() * 0.25 };
    c.castShadow = true;
    g.add(c); coins.push(c);
  }
  const update = (age, t = age) => {
    for (const c of coins) {
      const a = age - c.userData.delay;
      c.visible = a > 0 && a < 2.2;
      if (!c.visible) continue;
      const y = Math.max(-5, c.userData.vy * a - 9 * a * a);
      c.position.set(c.userData.vx * a, y, c.userData.vz * a);
      c.rotation.set(t * c.userData.spin, t * 2, 0.4);
    }
  };
  update(-1);
  return { group: g, update };
}

// ---------------------------------------------------------------- the street
/**
 * A straight street along the z axis. Road centered on x=0.
 * returns { group, cars: [...], lamps: [...] }
 */
export function street(seed = 7, o = {}) {
  const r = rng(seed);
  const g = new THREE.Group();
  const len = o.length ?? 220;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat(o.night ? "#2c5a2a" : "#4caf3f"));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  g.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(10, len), mat(o.night ? "#22294a" : "#4d5776", { rough: 0.95 }));
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0.02;
  road.receiveShadow = true;
  g.add(road);
  for (const side of [-1, 1]) {
    const walk = box(3, 0.25, len, o.night ? "#5a6070" : "#c9ccd3");
    walk.position.set(side * 7.5, 0.12, 0);
    g.add(walk);
    const strip = box(1.2, 0.1, len, o.night ? "#2c5a2a" : "#3f9a35");
    strip.position.set(side * 5.6, 0.05, 0);
    g.add(strip);
  }
  for (let z = -len / 2; z < len / 2; z += 8) {
    const dash = box(0.25, 0.05, 3, "#e9e4c8");
    dash.position.set(0, 0.04, z);
    g.add(dash);
  }
  const houses = [];
  for (const side of [-1, 1]) {
    for (let z = -len / 2 + 6; z < len / 2; z += 15 + r() * 4) {
      const h = house(r, { night: o.night });
      h.position.set(side * (18 + r() * 1.5), 0, z);
      h.rotation.y = side > 0 ? Math.PI : 0;
      g.add(h);
      houses.push(h);
      if (r() > 0.35) {
        const t = tree(r);
        t.position.set(side * 10.5, 0, z + 6 + r() * 3);
        g.add(t);
      }
    }
  }
  const lamps = [];
  for (const side of [-1, 1]) for (let z = -len / 2; z < len / 2; z += 18) {
    const l = lamp({ night: o.night && Math.abs(z) < 70 });
    l.position.set(side * 6.2, 0, z + (side > 0 ? 9 : 0));
    l.rotation.y = side > 0 ? 0 : Math.PI;
    g.add(l);
    lamps.push(l);
  }
  const cars = [];
  for (let i = 0; i < (o.cars ?? 10); i++) {
    const c = car(r, { night: o.night });
    const lane = i % 2 ? 2.4 : -2.4;
    c.position.set(lane, 0, -len / 2 + 10 + i * (len / (o.cars ?? 10)));
    c.rotation.y = lane > 0 ? Math.PI : 0;
    c.userData.lane = lane;
    c.userData.z0 = c.position.z;
    c.userData.v = 4 + r() * 4;
    g.add(c);
    cars.push(c);
  }
  const updateCars = (t) => {
    for (const c of cars) {
      const dir = c.userData.lane > 0 ? -1 : 1;
      let z = c.userData.z0 + dir * c.userData.v * t;
      z = ((z + len / 2) % len + len) % len - len / 2;
      c.position.z = z;
    }
  };
  return { group: g, cars, lamps, houses, updateCars };
}
