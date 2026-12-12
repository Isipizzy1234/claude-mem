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
  day: { top: "#5fb2ff", bottom: "#d8f0ff", fog: "#d4eaff", sun: "#ffffff", sunI: 2.8, hemiSky: "#e8f4ff", hemiGround: "#6a9a4a", hemiI: 1.9, sunPos: [35, 60, 45], exposure: 1.1 },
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
  const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 400);
  return { renderer, scene, camera, sun, hemi, sky };
}

// ---------------------------------------------------------------- props
const HOUSE_COLORS = ["#c9b79c", "#8a5a44", "#e8d8b8", "#9aa7b8", "#d97b5f", "#b9c7a6", "#e6c46a"];
const ROOF_COLORS = ["#4b4f63", "#6b3a2e", "#3d4a5c", "#5a4a3a"];

export function house(r, o = {}) {
  const g = new THREE.Group();
  const w = o.w ?? 9 + r() * 4, d = o.d ?? 8 + r() * 3, h = o.h ?? 5 + r() * 4;
  const wall = HOUSE_COLORS[Math.floor(r() * HOUSE_COLORS.length)];
  const body = box(w, h, d, o.color ?? wall);
  body.position.y = h / 2;
  g.add(body);
  // gabled roof (triangular prism)
  const roofH = 2.5 + r() * 1.5;
  const shape = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.6, 0), new THREE.Vector2(w / 2 + 0.6, 0), new THREE.Vector2(0, roofH)]);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: d + 1, bevelEnabled: false });
  const roof = new THREE.Mesh(roofGeo, mat(o.roof ?? ROOF_COLORS[Math.floor(r() * ROOF_COLORS.length)]));
  roof.position.set(0, h, -d / 2 - 0.5);
  roof.castShadow = roof.receiveShadow = true;
  g.add(roof);
  // windows + door on the street side (+x)
  const winMat = mat(o.night ? "#ffd27a" : "#cfe6f2", o.night ? { emissive: "#ffb347", emissiveIntensity: 1.2 } : { rough: 0.3 });
  for (const zz of [-d * 0.25, d * 0.25]) for (const yy of [h * 0.35, h * 0.72]) {
    if (yy > h - 0.8) continue;
    const win = box(0.2, 1.4, 1.4, winMat);
    win.position.set(w / 2 + 0.05, yy, zz);
    g.add(win);
    const frame = box(0.15, 1.7, 1.7, "#f4f1ea");
    frame.position.set(w / 2 + 0.02, yy, zz);
    g.add(frame);
  }
  const door = box(0.2, 2.3, 1.3, "#5a3a24");
  door.position.set(w / 2 + 0.05, 1.15, 0);
  g.add(door);
  const chimney = box(0.9, 2, 0.9, "#9a4a3a");
  chimney.position.set(-w * 0.25, h + roofH * 0.6, d * 0.2);
  g.add(chimney);
  return g;
}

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
function faceTexture(expr = "neutral", skin = "#f5cd30") {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = skin;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = "#1d1b2f";
  g.strokeStyle = "#1d1b2f";
  g.lineCap = "round";
  g.lineWidth = 12;
  const eyes = (h = 34) => { g.beginPath(); g.ellipse(92, 112, 12, h / 2, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(164, 112, 12, h / 2, 0, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(95, 103, 4, 0, 7); g.arc(167, 103, 4, 0, 7); g.fill(); g.fillStyle = "#1d1b2f"; };
  if (expr === "shock") {
    g.fillStyle = "#fff"; g.beginPath(); g.arc(88, 106, 20, 0, 7); g.arc(168, 106, 20, 0, 7); g.fill(); g.stroke();
    g.fillStyle = "#1d1b2f"; g.beginPath(); g.arc(88, 106, 7, 0, 7); g.arc(168, 106, 7, 0, 7); g.fill();
    g.beginPath(); g.ellipse(128, 178, 18, 24, 0, 0, 7); g.fill();
  } else if (expr === "sad") {
    eyes(26); g.beginPath(); g.arc(128, 200, 34, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke();
    g.lineWidth = 8; g.beginPath(); g.moveTo(66, 78); g.lineTo(104, 88); g.moveTo(190, 78); g.lineTo(152, 88); g.stroke();
  } else if (expr === "grin") {
    eyes(); g.beginPath(); g.moveTo(84, 160); g.lineTo(172, 160); g.quadraticCurveTo(170, 210, 128, 212); g.quadraticCurveTo(86, 210, 84, 160); g.fill();
    g.fillStyle = "#fff"; g.fillRect(94, 162, 68, 14);
  } else if (expr === "smug") {
    eyes(24); g.beginPath(); g.moveTo(96, 176); g.quadraticCurveTo(140, 192, 170, 160); g.stroke();
  } else if (expr === "angry") {
    eyes(26); g.lineWidth = 10; g.beginPath(); g.moveTo(64, 76); g.lineTo(106, 94); g.moveTo(192, 76); g.lineTo(150, 94); g.stroke();
    g.lineWidth = 12; g.beginPath(); g.moveTo(100, 180); g.lineTo(156, 180); g.stroke();
  } else {
    eyes(); g.beginPath(); g.arc(128, 140, 40, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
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
  const L = { skin: "#f5cd30", shirt: "#2f6fdb", pants: "#2a2f45", hair: "#4a2e1c", ...look };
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
  const setFace = (expr) => {
    if (!faceMats[expr]) faceMats[expr] = faceTexture(expr, L.skin);
    faceMat.map = faceMats[expr];
    faceMat.needsUpdate = true;
  };
  return { group: g, parts: { legL, legR, armL, armR, head, torso }, setFace };
}

// walk cycle as a pure function of time
export function pose(av, t, { walk = 0, wave = 0, armsUp = 0 } = {}) {
  const s = Math.sin(t * 9) * 0.6 * walk;
  av.parts.legL.rotation.x = s;
  av.parts.legR.rotation.x = -s;
  av.parts.armL.rotation.x = -s;
  av.parts.armR.rotation.x = s;
  if (wave) av.parts.armR.rotation.z = Math.PI * 0.85 + Math.sin(t * 10) * 0.25 * wave;
  if (armsUp) { av.parts.armL.rotation.z = -Math.PI * 0.85 * armsUp; av.parts.armR.rotation.z = Math.PI * 0.85 * armsUp; }
  av.group.position.y = Math.abs(Math.sin(t * 9)) * 0.12 * walk;
}

// ---------------------------------------------------------------- rain cloud over a head
export function rainCloud(seed = 3) {
  const r = rng(seed);
  const g = new THREE.Group();
  const cm = mat("#6f7684", { rough: 1 });
  for (let i = 0; i < 7; i++) {
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7 + r() * 0.4, 1), cm);
    p.position.set((r() - 0.5) * 2.6, (r() - 0.5) * 0.4, (r() - 0.5) * 1.2);
    p.castShadow = true;
    g.add(p);
  }
  const drops = [];
  const dm = new THREE.MeshBasicMaterial({ color: "#7fc4ff" });
  for (let i = 0; i < 26; i++) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.45, 0.07), dm);
    d.userData = { x: (r() - 0.5) * 2.6, z: (r() - 0.5) * 1.2, ph: r() };
    g.add(d);
    drops.push(d);
  }
  const update = (t, fall = 3.2) => {
    for (const d of drops) {
      const k = (t * 1.6 + d.userData.ph) % 1;
      d.position.set(d.userData.x, -0.5 - k * fall, d.userData.z);
      d.visible = k < 0.95;
    }
  };
  update(0);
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
      h.position.set(side * (16 + r() * 2), 0, z);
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
