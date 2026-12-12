// In this town, every time you lie, a tiny rain cloud appears over your head.
export function setup(api) {
  const { THREE, scene, camera, street, avatar, rainCloud, pose, car, rng } = api;
  const town = street(11, { cars: 10, length: 260 });
  scene.add(town.group);
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const lerp = (a, b, k) => a + (b - a) * k;
  const cam = (from, to, lookA, lookB, k) => {
    const e = ease(Math.min(1, Math.max(0, k)));
    camera.position.set(lerp(from[0], to[0], e), lerp(from[1], to[1], e), lerp(from[2], to[2], e));
    camera.lookAt(lerp(lookA[0], lookB[0], e), lerp(lookA[1], lookB[1], e), lerp(lookA[2], lookB[2], e));
  };
  const actors = [];
  function person(look, x, z, ry = 0, s = 1, cloudOpt = null) {
    const a = avatar(look);
    a.group.position.set(x, 0.25, z);
    a.group.rotation.y = ry;
    a.group.scale.setScalar(s);
    scene.add(a.group);
    const entry = { a, x, z, s, cloud: null, walk: 0, vz: 0, cloudScale: 1 };
    if (cloudOpt) {
      const c = rainCloud(Math.floor(x * 10 + z));
      c.group.scale.setScalar(cloudOpt.scale ?? 0.6);
      scene.add(c.group);
      entry.cloud = c;
      entry.cloudFrom = cloudOpt.from ?? -1;
      entry.cloudScale = cloudOpt.scale ?? 0.6;
    }
    actors.push(entry);
    return entry;
  }
  const looks = [
    { shirt: "#e8742b", pants: "#1f2638", hat: "hardhat", vest: true, skin: "#b9805a" },
    { shirt: "#2fae5a", pants: "#2a2f45", hair: "#2a1a10" },
    { shirt: "#7a4fd0", pants: "#3a3f52", hair: "#e8a33d", longHair: true },
    { shirt: "#f2c12e", pants: "#2f6fdb", hat: "cap", hatColor: "#2f6fdb", skin: "#8a5a3a" },
    { shirt: "#d9372b", pants: "#1f2638", hair: "#4a2e1c" },
  ];
  // intro walker with a cloud
  const walker = person(looks[0], -7.2, 46, 0, 1, { scale: 0.55 });
  walker.walk = 1; walker.vz = -1.6;
  // crowd: two liars among them
  person(looks[1], -7.6, 8, 0.6, 1);
  person(looks[2], -6.8, 4, 0.2, 1, { scale: 0.5 });
  person(looks[3], 7.4, 6, -0.4, 1);
  person(looks[4], 7.8, 1, -0.2, 1, { scale: 0.5 });
  person({ shirt: "#3a7bd5", pants: "#2a2f45", hair: "#111" }, -8.2, -1, 0.3, 1);
  // dealer next to a parked car with heavy rain
  const dealer = person({ shirt: "#22263a", pants: "#22263a", hair: "#111", skin: "#f1c27d" }, 7.6, -34, -0.6, 1, { scale: 0.6 });
  dealer.a.setFace("grin");
  const parked = car(rng(3), { color: "#d9372b" });
  parked.position.set(4.4, 0, -36);
  scene.add(parked);
  // kid in front of a house
  const kid = person({ shirt: "#36c26b", pants: "#2f6fdb", hair: "#7a4a2a" }, -8.4, -62, 0.4, 0.72, { scale: 0.5 });
  kid.a.setFace("smug");
  // politician with podium and umbrella
  const pol = person({ shirt: "#1f2638", pants: "#1f2638", hair: "#cfcfd8", skin: "#f1c27d" }, 7.8, -92, -0.5, 1, { scale: 0.6 });
  pol.a.setFace("smug");
  const podium = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.3, 1.2), new THREE.MeshStandardMaterial({ color: "#7a4a2a", roughness: 0.6 }));
  podium.position.set(6.6, 1.4, -89.8); podium.rotation.y = -0.5; podium.castShadow = true; scene.add(podium);
  const umb = new THREE.Group();
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.8, 10, 1, true), new THREE.MeshStandardMaterial({ color: "#2f6fdb", side: THREE.DoubleSide, roughness: 0.5 }));
  canopy.position.y = 6.6; canopy.castShadow = true;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2), new THREE.MeshStandardMaterial({ color: "#222" }));
  stick.position.y = 5;
  umb.add(canopy, stick); umb.position.set(8.6, 0.25, -92.3); scene.add(umb);
  // first date at a sidewalk table
  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.15, 16), new THREE.MeshStandardMaterial({ color: "#f4f1ea" }));
  top.position.y = 2.4; top.castShadow = true;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.4), new THREE.MeshStandardMaterial({ color: "#333" }));
  leg.position.y = 1.2;
  table.add(top, leg); table.position.set(-7.6, 0.25, -120); scene.add(table);
  const boy = person({ shirt: "#3a7bd5", pants: "#2a2f45", hair: "#3a2a1a" }, -7.6, -117.6, Math.PI, 0.95, { scale: 0.45, from: 0.55 });
  const girl = person({ shirt: "#ff6b9a", pants: "#6b4ff0", hair: "#e8a33d", longHair: true }, -7.6, -122.4, 0, 0.95);
  girl.a.setFace("grin");
  // weatherman with a "SUNNY" board and a huge cloud
  const wm = person({ shirt: "#f4f4f4", pants: "#22263a", hair: "#4a2e1c" }, 7.6, -150, -0.4, 1, { scale: 0.9 });
  wm.a.setFace("grin");
  const c = document.createElement("canvas"); c.width = 512; c.height = 320;
  const g = c.getContext("2d");
  g.fillStyle = "#2f6fdb"; g.fillRect(0, 0, 512, 320);
  g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(160, 160, 80, 0, 7); g.fill();
  g.fillStyle = "#fff"; g.font = "900 72px Montserrat, sans-serif"; g.fillText("SUNNY", 270, 185);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.BoxGeometry(5, 3.2, 0.2), [0, 0, 0, 0, 0, 0].map((_, i) => i === 4 ? new THREE.MeshStandardMaterial({ map: tex }) : new THREE.MeshStandardMaterial({ color: "#222" })));
  board.position.set(10.4, 4.2, -152); board.rotation.y = -0.4; board.castShadow = true; scene.add(board);

  for (const l of town.lamps) for (const e of actors) if (Math.abs(l.position.z - e.z) < 9 && Math.sign(l.position.x) === Math.sign(e.x)) l.visible = false;
  // camera that frames an actor's head from a distance, slowly pushing in
  const frame = (e, k, { dist = 9, height = 1.2, side = 1, push = 1.2, yaw = 0.55 } = {}) => {
    const hx = e.a.group.position.x, hz = e.a.group.position.z, hy = 5 * e.s + 0.4;
    const dx = -Math.sign(e.x) * Math.sin(yaw) * side, dz = Math.cos(yaw);
    const dd = dist - push * ease(Math.min(1, k));
    camera.position.set(hx + dx * dd, hy + height, hz + dz * dd);
    camera.lookAt(hx, hy - 0.6, hz);
  };
  function update(t) {
    town.updateCars(t);
    for (const e of actors) {
      const z = e.z + e.vz * t;
      e.a.group.position.z = z;
      pose(e.a, t, { walk: e.walk });
      if (e.cloud) {
        const on = t >= (e.cloudFromAbs ?? 0);
        e.cloud.group.visible = on;
        const headY = 6.6 * e.s + 1.0;
        e.cloud.group.position.set(e.a.group.position.x, headY + Math.sin(t * 2 + e.x) * 0.08, z);
        e.cloud.update(t);
      }
    }
    boy.a.parts.head.rotation.x = 0;
  }
  const S = {
    intro(t, k, d) { cam([-1, 15, 78], [-2.5, 8.5, 58], [-5, 2, 20], [-7, 5, 40], k / d); },
    crowd(t, k, d) { cam([-1, 7.5, 18], [-2, 7, 15], [-7, 4, 4], [-7, 4, 3], k / d); },
    dealer(t, k, d) { frame(dealer, k / d, { dist: 13, height: 1.4, yaw: 0.7 }); },
    kid(t, k, d) { frame(kid, k / d, { dist: 9, height: 1.0, yaw: 0.6 }); },
    politician(t, k, d) { frame(pol, k / d, { dist: 14, height: 3.2, yaw: 0.75 }); },
    date(t, k, d) {
      // the cloud pops over the boy halfway through the line
      boy.cloudFromAbs = t - k + d * 0.55;
      cam([-1.2, 6.5, -110], [-2.2, 6, -112], [-7.6, 4.2, -121], [-7.6, 4.4, -121], k / d);
    },
    weatherman(t, k, d) { frame(wm, k / d, { dist: 15, height: 2.6, yaw: 0.7 }); },
    outro(t, k, d) { cam([0, 9, -150], [0, 34, -175], [0, 4, -175], [0, 0, -100], k / d); },
    default(t, k, d) { cam([0, 14, 60], [0, 14, 60], [0, 2, 0], [0, 2, 0], 0); },
  };
  return { shots: S, update };
}
