// In this town, every time you lie, a tiny rain cloud appears over your head.
export function setup(api) {
  const { THREE, scene, camera, street, avatar, rainCloud, animate, car, rng, hemi, sun } = api;
  const town = street(11, { cars: 12, length: 360 });
  scene.add(town.group);
  const hemiI = hemi.intensity, sunI = sun.intensity;
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (k) => Math.max(0, Math.min(1, k));
  const ramp = (k, a, b) => clamp((k - a) / (b - a));
  let shake = 0;
  const cam = (from, to, lookA, lookB, k) => {
    const e = ease(clamp(k));
    camera.position.set(lerp(from[0], to[0], e), lerp(from[1], to[1], e), lerp(from[2], to[2], e));
    camera.lookAt(lerp(lookA[0], lookB[0], e), lerp(lookA[1], lookB[1], e), lerp(lookA[2], lookB[2], e));
  };

  const actors = [];
  let seedN = 1;
  function person(look, x, z, ry = 0, s = 1, cloud = null) {
    const a = avatar(look);
    a.size = s;
    a.group.position.set(x, 0.25, z);
    a.group.rotation.y = ry;
    scene.add(a.group);
    const e = { a, x, z, s, ry, seed: seedN++, vz: 0, behave: () => ({}) };
    if (cloud) {
      e.cloud = rainCloud(Math.floor(Math.abs(x * 10 + z)) + 3);
      e.cloudSize = cloud.size ?? 0.6;
      scene.add(e.cloud.group);
    }
    actors.push(e);
    return e;
  }
  const looks = [
    { shirt: "#e8742b", pants: "#1f2638", hat: "hardhat", vest: true, skin: "#b9805a" },
    { shirt: "#2fae5a", pants: "#2a2f45", hair: "#2a1a10" },
    { shirt: "#7a4fd0", pants: "#3a3f52", hair: "#e8a33d", longHair: true },
    { shirt: "#f2c12e", pants: "#2f6fdb", hat: "cap", hatColor: "#2f6fdb", skin: "#8a5a3a" },
    { shirt: "#d9372b", pants: "#1f2638", hair: "#4a2e1c" },
  ];

  // ---- cast
  const walker = person(looks[0], -7.2, 46, 0, 1, { size: 0.6 });
  walker.vz = -1.6;
  const honest1 = person(looks[1], -7.6, 6.6, 1.2, 1);
  const liar1 = person(looks[2], -6.6, 4, 1.4, 1, { size: 0.5 });
  const honest2 = person(looks[3], 7.4, 6, -0.4, 1);
  const liar2 = person(looks[4], 7.8, 1, -0.2, 1, { size: 0.5 });
  const honest3 = person({ shirt: "#3a7bd5", pants: "#2a2f45", hair: "#111" }, -8, 1.4, 1.5, 1);
  const dealer = person({ shirt: "#22263a", pants: "#22263a", hair: "#111", skin: "#f1c27d" }, 7.6, -34, -0.6, 1, { size: 0.65 });
  const parked = car(rng(3), { color: "#d9372b" });
  parked.position.set(4.4, 0, -36);
  scene.add(parked);
  const kid = person({ shirt: "#36c26b", pants: "#2f6fdb", hair: "#7a4a2a" }, -8.4, -62, 0.4, 0.72, { size: 0.5 });
  const pol = person({ shirt: "#1f2638", pants: "#1f2638", hair: "#cfcfd8", skin: "#f1c27d" }, 7.8, -92, -0.5, 1, { size: 0.65 });
  const podium = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.3, 1.2), new THREE.MeshStandardMaterial({ color: "#7a4a2a", roughness: 0.6 }));
  podium.position.set(6.6, 1.4, -89.8); podium.rotation.y = -0.5; podium.castShadow = true; scene.add(podium);
  const umb = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.8, 10, 1, true), new THREE.MeshStandardMaterial({ color: "#2f6fdb", side: THREE.DoubleSide, roughness: 0.5 }));
  canopy.position.y = 6.6; canopy.castShadow = true;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2), new THREE.MeshStandardMaterial({ color: "#222" }));
  stick.position.y = 5;
  umb.add(canopy, stick); umb.position.set(8.6, 0.25, -92.3); scene.add(umb);
  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.15, 16), new THREE.MeshStandardMaterial({ color: "#f4f1ea" }));
  top.position.y = 2.4; top.castShadow = true;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.4), new THREE.MeshStandardMaterial({ color: "#333" }));
  leg.position.y = 1.2;
  table.add(top, leg); table.position.set(-7.6, 0.25, -120); scene.add(table);
  const boy = person({ shirt: "#3a7bd5", pants: "#2a2f45", hair: "#3a2a1a" }, -7.6, -117.6, Math.PI, 0.95, { size: 0.45 });
  const girl = person({ shirt: "#ff6b9a", pants: "#6b4ff0", hair: "#e8a33d", longHair: true }, -7.6, -122.4, 0, 0.95);
  const wm = person({ shirt: "#f4f4f4", pants: "#22263a", hair: "#4a2e1c" }, 7.6, -150, -0.4, 1, { size: 0.95 });
  const c = document.createElement("canvas"); c.width = 512; c.height = 320;
  const g = c.getContext("2d");
  g.fillStyle = "#2f6fdb"; g.fillRect(0, 0, 512, 320);
  g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(160, 160, 80, 0, 7); g.fill();
  g.fillStyle = "#fff"; g.font = "900 72px Montserrat, sans-serif"; g.fillText("SUNNY", 270, 185);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.BoxGeometry(5, 3.2, 0.2), [0, 0, 0, 0, 0, 0].map((_, i) => (i === 4 ? new THREE.MeshStandardMaterial({ map: tex }) : new THREE.MeshStandardMaterial({ color: "#222" }))));
  board.position.set(10.4, 4.2, -152); board.rotation.y = -0.4; board.castShadow = true; scene.add(board);
  for (const l of town.lamps) for (const e of actors) if (Math.abs(l.position.z - e.z) < 9 && Math.sign(l.position.x) === Math.sign(e.x)) l.visible = false;

  // ---- behaviour per shot. shot = { name, k (0..1 progress) }
  let shot = { name: "", k: 0 };
  const inShot = (n) => shot.name === n;
  // cloud age: seconds since it appeared (99 = always raining); popAt is a shot-relative moment
  const ageAt = (n, popAt, t0, d) => (inShot(n) ? (shot.k - popAt) * d : 99);
  walker.behave = (t, d) => {
    const k = shot.k;
    return { walk: 1, face: inShot("intro") && k > 0.45 ? "worried" : "neutral", gesture: k > 0.6 ? "wipe" : null, gk: ramp(k, 0.6, 0.7), age: ageAt("intro", 0.38, 0, d) };
  };
  const crowdLiar = (delay) => (t, d) => {
    const k = inShot("crowd") ? shot.k : 1;
    const a = inShot("crowd") ? (k - delay) * d : 99;
    return { face: a > 0.3 ? (a > 1.2 ? "sad" : "shock") : "smirk", gesture: a > 0.3 ? "lookUp" : null, gk: clamp((a - 0.3) * 3), age: a };
  };
  liar1.behave = crowdLiar(0.15);
  liar2.behave = crowdLiar(0.4);
  const laugher = (yaw) => () => {
    const k = inShot("crowd") ? shot.k : 1;
    return { face: k > 0.35 ? "laugh" : "happy", gesture: k > 0.35 ? "point" : null, gk: ramp(k, 0.35, 0.5), lookYaw: yaw };
  };
  honest1.behave = laugher(0.5);
  honest2.behave = laugher(-0.4);
  honest3.behave = () => ({ face: shot.k > 0.5 ? "grin" : "happy", gesture: "cross" });
  dealer.behave = () => ({ face: "grin", talk: inShot("dealer"), gesture: inShot("dealer") ? "present" : null, gk: ramp(shot.k, 0.25, 0.4) });
  kid.behave = (t, d) => {
    const k = inShot("kid") ? shot.k : 1;
    const soaked = k > 0.5;
    return { face: soaked ? (k > 0.75 ? "cry" : "panic") : "smirk", talk: !soaked && inShot("kid"), gesture: soaked ? "flinch" : "cross", gk: soaked ? ramp(k, 0.5, 0.58) : 1, age: ageAt("kid", 0.42, 0, d) };
  };
  pol.behave = () => ({ face: "smirk", talk: inShot("politician"), gesture: inShot("politician") ? (shot.k > 0.5 ? "point" : "present") : null, gk: 1 });
  boy.behave = (t, d) => {
    const k = inShot("date") ? shot.k : 1;
    const lied = k > 0.55;
    return { face: lied ? (k > 0.68 ? "worried" : "shock") : "happy", talk: !lied && inShot("date"), gesture: lied ? "lookUp" : null, gk: ramp(k, 0.58, 0.66), age: ageAt("date", 0.55, 0, d) };
  };
  girl.behave = () => {
    const k = inShot("date") ? shot.k : 1;
    return { face: k > 0.62 ? "angry" : "happy", talk: k < 0.55 && inShot("date"), gesture: k > 0.66 ? "cross" : null, gk: ramp(k, 0.66, 0.74) };
  };
  // two lightning strikes during the weatherman line; each flickers for 0.3s, he reacts for ~1s
  const strikes = [0.42, 0.78];
  wm.behave = (t, d) => {
    let flash = 0, react = 0;
    if (inShot("weatherman")) for (const s0 of strikes) {
      const dt = (shot.k - s0) * d;
      if (dt >= 0 && dt < 0.3) flash = Math.max(flash, dt < 0.08 || (dt > 0.14 && dt < 0.22) ? 1 : 0.35);
      if (dt >= 0 && dt < 1.1) react = Math.max(react, 1 - dt / 1.1);
    }
    return { face: react > 0 ? (react > 0.5 ? "shock" : "panic") : "grin", talk: inShot("weatherman") && !react, gesture: react > 0 ? "flinch" : "present", gk: react > 0 ? Math.min(1, react * 3) : 1, flash };
  };

  function animateAll(t, d) {
    let flashMax = 0;
    for (const e of actors) {
      const z = e.z + e.vz * t;
      e.a.group.position.z = z;
      const o = e.behave(t, d);
      animate(e.a, t, { seed: e.seed, ...o });
      if (e.cloud) {
        const cy = (5.6 * e.s + 1.6) + 0.25 + Math.sin(t * 2 + e.x) * 0.08;
        e.cloud.group.position.set(e.a.group.position.x, cy, z);
        const f = e.cloud.update(t, { age: o.age ?? 99, size: e.cloudSize, ground: cy - 0.25, flash: o.flash });
        flashMax = Math.max(flashMax, f);
      }
    }
    hemi.intensity = hemiI * (1 + flashMax * 1.6);
    sun.intensity = sunI * (1 - flashMax * 0.3);
    shake = flashMax;
  }
  const applyShake = (t) => {
    if (!shake) return;
    camera.position.x += Math.sin(t * 91) * 0.18 * shake;
    camera.position.y += Math.cos(t * 77) * 0.14 * shake;
  };
  // camera that frames an actor's head from a distance, slowly pushing in
  const frame = (e, k, { dist = 9, height = 1.2, side = 1, push = 1.2, yaw = 0.55 } = {}) => {
    const hx = e.a.group.position.x, hz = e.a.group.position.z, hy = 5 * e.s + 0.4;
    const dx = -Math.sign(e.x) * Math.sin(yaw) * side, dz = Math.cos(yaw);
    const dd = dist - push * ease(clamp(k));
    camera.position.set(hx + dx * dd, hy + height, hz + dz * dd);
    camera.lookAt(hx, hy - 0.6, hz);
  };
  const C = {
    intro(t, k, d) { cam([-1, 15, 78], [-2.5, 8.5, 58], [-5, 2, 20], [-7, 5, 40], k / d); },
    crowd(t, k, d) { cam([6, 8.5, 6.5], [4.5, 8, 5.5], [-7.4, 4.6, 4], [-7.4, 4.8, 4], k / d); },
    dealer(t, k, d) { frame(dealer, k / d, { dist: 13, height: 1.4, yaw: 0.7 }); },
    kid(t, k, d) { frame(kid, k / d, { dist: 9, height: 1.0, yaw: 0.6 }); },
    politician(t, k, d) { frame(pol, k / d, { dist: 14, height: 3.2, yaw: 0.75 }); },
    date(t, k, d) { cam([4, 9.5, -110], [2.5, 9, -112], [-7.6, 5.6, -120], [-7.6, 5.8, -120], k / d); },
    weatherman(t, k, d) { frame(wm, k / d, { dist: 15, height: 2.6, yaw: 0.7 }); },
    outro(t, k, d) { cam([0, 9, -168], [0, 30, -190], [3, 4, -150], [0, 0, -110], k / d); },
    default(t, k, d) { cam([0, 14, 60], [0, 14, 60], [0, 2, 0], [0, 2, 0], 0); },
  };
  const S = {};
  for (const [name, fn] of Object.entries(C)) {
    S[name] = (t, k, d) => {
      shot = { name, k: clamp(k / d) };
      animateAll(t, d);
      fn(t, k, d);
      applyShake(t);
    };
  }
  function update(t) { town.updateCars(t); }
  return { shots: S, update };
}
