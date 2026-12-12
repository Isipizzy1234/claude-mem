// In this town, your bank balance floats right above your head.
export function setup(api) {
  const { THREE, scene, camera, street, avatar, animate, car, rng, headTag, coinBurst, SKINS } = api;
  const town = street(23, { cars: 12, length: 360 });
  scene.add(town.group);
  const ease = (k) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (k) => Math.max(0, Math.min(1, k));
  const ramp = (k, a, b) => clamp((k - a) / (b - a));
  const cam = (from, to, lookA, lookB, k) => {
    const e = ease(clamp(k));
    camera.position.set(lerp(from[0], to[0], e), lerp(from[1], to[1], e), lerp(from[2], to[2], e));
    camera.lookAt(lerp(lookA[0], lookB[0], e), lerp(lookA[1], lookB[1], e), lerp(lookA[2], lookB[2], e));
  };
  const GREEN = "#3dff7a", RED = "#ff4b4b", GOLD = "#ffd23f";
  const money = (v) => (v < 0 ? "-$" : "$") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: Math.abs(v) < 100 && v % 1 ? 2 : 0, maximumFractionDigits: Math.abs(v) < 100 ? 2 : 0 });
  const colorOf = (v) => (v < 0 ? RED : v < 100 ? GOLD : GREEN);

  const actors = [];
  let seedN = 1;
  function person(look, x, z, ry = 0, s = 1, balance = null) {
    const a = avatar(look);
    a.size = s;
    a.group.position.set(x, 0.25, z);
    a.group.rotation.y = ry;
    scene.add(a.group);
    const e = { a, x, z, s, seed: seedN++, vz: 0, behave: () => ({}), balance };
    if (balance !== null) {
      e.tag = headTag({ w: 3.6 * Math.max(0.8, s) });
      scene.add(e.tag.sprite);
    }
    actors.push(e);
    return e;
  }

  // ---- cast (real-life skin tones)
  const walker = person({ shirt: "#2f6fdb", pants: "#2a2f45", hair: "#3a2a1a", skin: SKINS[1] }, -7.2, 46, 0, 1, 2340);
  walker.vz = -1.6;
  const c1 = person({ shirt: "#2fae5a", pants: "#2a2f45", hair: "#2a1a10", skin: SKINS[4] }, -7.6, 6.6, 1.2, 1, 540);
  const c2 = person({ shirt: "#7a4fd0", pants: "#3a3f52", hair: "#e8a33d", longHair: true, skin: SKINS[0] }, -6.6, 4, 1.4, 1, -2100);
  const c3 = person({ shirt: "#e8742b", pants: "#2a2f45", hair: "#111", skin: SKINS[6] }, -8, 1.4, 1.5, 1, 18250);
  // flex guy + sports car
  const flex = person({ shirt: "#111318", pants: "#e8e8ee", hair: "#111", skin: SKINS[2], hat: "cap", hatColor: "#111318" }, 7.6, -34, -0.7, 1, -47000);
  const sports = car(rng(9), { color: "#ffcc00" });
  sports.position.set(4.6, 0, -37);
  sports.scale.set(1.05, 0.8, 1.15);
  scene.add(sports);
  // grandpa + bench + pigeons + coins
  const gramps = person({ shirt: "#8a6a4a", pants: "#4a4a52", hair: "#e6e6ea", skin: SKINS[1] }, -8, -62, 0.7, 0.95, 4200000);
  const bench = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: "#8a5a30", roughness: 0.8 });
  for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.18, 4.2), wood); p.position.set(i * 0.4 - 0.4, 1.5, 0); p.castShadow = true; bench.add(p); }
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 4.2), wood); back.position.set(-0.75, 2.2, 0); bench.add(back);
  bench.position.set(-10.2, 0.25, -60); bench.rotation.y = 0; scene.add(bench);
  const pigeons = [];
  const pr = rng(41);
  for (let i = 0; i < 7; i++) {
    const pg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), new THREE.MeshStandardMaterial({ color: "#8d93a3", roughness: 0.9 }));
    body.scale.set(1, 0.8, 1.4);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshStandardMaterial({ color: "#5d6a80" }));
    head.position.set(0, 0.25, 0.38);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.15, 6), new THREE.MeshStandardMaterial({ color: "#f2a33a" }));
    beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.24, 0.56);
    pg.add(body, head, beak);
    pg.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    pg.position.set(-5.5 + pr() * 2.4, 0.5, -63 + pr() * 4);
    pg.rotation.y = pr() * 6.28;
    pg.userData = { ph: pr() * 6, head };
    scene.add(pg); pigeons.push(pg);
  }
  const coins = coinBurst(7, 22);
  coins.group.position.set(-8, 7.2, -62);
  scene.add(coins.group);
  // influencer with phone
  const infl = person({ shirt: "#ff6b9a", pants: "#f4f4f4", hair: "#2a1a10", longHair: true, skin: SKINS[3] }, 7.8, -92, -0.6, 1, 12);
  const phone = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.08), new THREE.MeshStandardMaterial({ color: "#15161c", roughness: 0.3 }));
  phone.position.set(0, -2.05, 0.35);
  infl.a.parts.armR.add(phone);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.12, 8, 28), new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 1.2 }));
  ring.position.set(7.2, 5.2, -96); ring.rotation.y = -0.6; scene.add(ring);
  const rstand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.3), new THREE.MeshStandardMaterial({ color: "#222" }));
  rstand.position.set(7.2, 2.3, -96); scene.add(rstand);
  // date
  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.15, 16), new THREE.MeshStandardMaterial({ color: "#f4f1ea" }));
  top.position.y = 2.4; top.castShadow = true;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.4), new THREE.MeshStandardMaterial({ color: "#333" }));
  leg.position.y = 1.2;
  table.add(top, leg); table.position.set(-7.6, 0.25, -120); scene.add(table);
  const boy = person({ shirt: "#3a7bd5", pants: "#2a2f45", hair: "#3a2a1a", skin: SKINS[5] }, -7.6, -117.6, Math.PI, 0.95, 3.5);
  const girl = person({ shirt: "#c0392b", pants: "#2a2f45", hair: "#e8a33d", longHair: true, skin: SKINS[0] }, -7.6, -122.4, 0, 0.95);
  // payday crowd in the middle of the street
  const pay = [];
  const pc = [["#2fae5a", SKINS[2]], ["#f2c12e", SKINS[6]], ["#7a4fd0", SKINS[0]], ["#e8742b", SKINS[4]], ["#36c2c2", SKINS[1]], ["#d9372b", SKINS[3]]];
  pc.forEach(([shirt, skin], i) => {
    const x = -5 + (i % 3) * 5 + (i > 2 ? 2.5 : 0), z = -150 - (i > 2 ? 5 : 0);
    pay.push(person({ shirt, pants: "#2a2f45", hair: ["#111", "#3a2a1a", "#e8a33d"][i % 3], longHair: i % 2 === 1, skin }, x, z, 0, 1, -300 - i * 410));
  });
  const hero = pay[1];
  for (const l of town.lamps) for (const e of actors) if (Math.abs(l.position.z - e.z) < 9 && Math.abs(l.position.x - e.x) < 6) l.visible = false;

  // ---- behaviour per shot
  let shot = { name: "", k: 0, d: 1 };
  const inShot = (n) => shot.name === n;
  const pk = (n) => (inShot(n) ? shot.k : 1);
  walker.behave = () => ({ walk: 1, face: "happy", value: 2340 });
  c1.behave = () => ({ face: pk("crowd") > 0.4 ? "laugh" : "happy", gesture: pk("crowd") > 0.4 ? "point" : null, gk: ramp(pk("crowd"), 0.4, 0.55), lookYaw: 0.5, value: 540 });
  c2.behave = () => ({ face: pk("crowd") > 0.35 ? "cry" : "smirk", gesture: pk("crowd") > 0.35 ? "lookUp" : "cross", gk: 1, value: -2100 });
  c3.behave = () => ({ face: "smirk", gesture: "cross", value: 18250 });
  flex.behave = () => {
    const k = pk("flex");
    const v = inShot("flex") ? lerp(125000, -47000, ease(ramp(k, 0.4, 0.75))) : -47000;
    const busted = v < 0;
    return { face: busted ? (k > 0.85 ? "cry" : "panic") : "smirk", gesture: busted ? "wipe" : "cross", gk: busted ? ramp(k, 0.55, 0.65) : 1, value: Math.round(v / 10) * 10, glitch: busted && k < 0.85 };
  };
  gramps.behave = () => {
    const k = pk("grandpa");
    const v = inShot("grandpa") ? lerp(0, 4200000, ease(ramp(k, 0.45, 0.8))) : 4200000;
    return { face: k > 0.8 ? "smirk" : "happy", gesture: k < 0.6 ? "present" : "cross", gk: 1, lookYaw: k < 0.6 ? 0.5 : 0, value: Math.round(v / 1000) * 1000, coinsAge: inShot("grandpa") ? (k - 0.78) * shot.d : -1 };
  };
  infl.behave = () => {
    const k = pk("influencer");
    const busted = k > 0.6;
    return { face: busted ? "worried" : "wink", gesture: busted ? "wipe" : "point", gk: 1, lookYaw: busted ? 0 : -0.5, value: 12 };
  };
  boy.behave = () => {
    const k = pk("date");
    return { face: k > 0.6 ? "worried" : "happy", talk: k < 0.5 && inShot("date"), gesture: k > 0.6 ? "wipe" : null, gk: ramp(k, 0.6, 0.7), value: 3.5 };
  };
  girl.behave = () => {
    const k = pk("date");
    return { face: k > 0.62 ? "angry" : k > 0.45 ? "shock" : "happy", gesture: k > 0.66 ? "cross" : k > 0.4 ? "lookUp" : null, gk: k > 0.66 ? ramp(k, 0.66, 0.74) : ramp(k, 0.4, 0.48), lookUp: 0 };
  };
  pay.forEach((e, i) => {
    e.behave = () => {
      const k = inShot("payday") ? shot.k : inShot("outro") ? 1 : 0;
      const paid = k > 0.25 + i * 0.03;
      const rent = k > 0.82;
      let v = e.balance;
      if (paid) v = 2800 + i * 370;
      if (rent) v = 2800 + i * 370 - 2900 - i * 300;
      return { face: rent ? "sad" : paid ? "laugh" : "worried", gesture: rent ? null : paid ? (i % 2 ? "hop" : "armsUp") : null, gk: 1, value: v, payPop: paid && !rent ? (k - 0.25 - i * 0.03) * shot.d : -1 };
    };
  });
  // outro: the hero's tag spins like a slot machine
  const heroBehave = hero.behave;
  hero.behave = (t) => {
    if (!inShot("outro")) return heroBehave(t);
    const n = Math.floor(t * 18);
    const fake = ((n * 7919) % 99999) - 30000;
    return { face: "shock", gesture: "lookUp", gk: 1, value: fake, slot: true };
  };

  function animateAll(t) {
    for (const e of actors) {
      e.a.group.position.z = e.z + e.vz * t;
      const o = e.behave(t);
      animate(e.a, t, { seed: e.seed, ...o });
      if (e.tag) {
        const v = o.value ?? e.balance;
        let col = colorOf(v);
        if (o.payPop >= 0 && o.payPop < 0.6) col = "#a8ffc4";
        const glitch = o.glitch && Math.sin(t * 47) > 0.6;
        e.tag.set(o.slot ? money(v).replace(/\d/g, (d, i) => (Math.floor(t * 20 + i) % 3 === 0 ? "?" : d)) : money(v), glitch ? "#ffffff" : col, 0.7 + 0.3 * Math.sin(t * 4 + e.seed));
        const pop = o.payPop >= 0 && o.payPop < 0.5 ? 1 + 0.35 * Math.sin((o.payPop / 0.5) * Math.PI) : 1;
        const w = 3.6 * Math.max(0.8, e.s) * pop;
        e.tag.sprite.scale.set(w, w / 4, 1);
        e.tag.sprite.position.set(e.a.group.position.x + (glitch ? Math.sin(t * 90) * 0.12 : 0), 5.6 * e.s + 2.1 + Math.sin(t * 2 + e.seed) * 0.08 + (e.a.group.position.y - 0.25), e.a.group.position.z);
      }
      if (o.coinsAge !== undefined) coins.update(o.coinsAge, t);
    }
    for (const p of pigeons) {
      const ph = p.userData.ph;
      p.userData.head.position.y = 0.25 - Math.max(0, Math.sin(t * 6 + ph)) * 0.2;
      p.position.y = 0.5 + Math.max(0, Math.sin(t * 3 + ph * 2)) * 0.1;
    }
  }
  const frame = (e, k, { dist = 9, height = 1.2, side = 1, push = 1.2, yaw = 0.55, lookY = -0.6 } = {}) => {
    const hx = e.a.group.position.x, hz = e.a.group.position.z, hy = 5 * e.s + 0.4;
    const dx = -Math.sign(e.x) * Math.sin(yaw) * side, dz = Math.cos(yaw);
    const dd = dist - push * ease(clamp(k));
    camera.position.set(hx + dx * dd, hy + height, hz + dz * dd);
    camera.lookAt(hx, hy + lookY, hz);
  };
  const C = {
    intro(t, k, d) { cam([-1, 14, 78], [-2.5, 8.5, 56], [-5, 3, 20], [-7, 6, 38], k / d); },
    crowd(t, k, d) { cam([6, 8.5, 6.5], [4.5, 8, 5.5], [-7.4, 5.2, 4], [-7.4, 5.4, 4], k / d); },
    flex(t, k, d) { frame(flex, k / d, { dist: 15, height: 2, yaw: 0.75, lookY: 0.4 }); },
    grandpa(t, k, d) { frame(gramps, k / d, { dist: 13, height: 2.4, yaw: 0.6, lookY: 0.6 }); },
    influencer(t, k, d) { frame(infl, k / d, { dist: 12, height: 1.6, yaw: 0.65, lookY: 0.6 }); },
    date(t, k, d) { cam([4, 10, -110], [2.5, 9.5, -112], [-7.6, 6.2, -120], [-7.6, 6.4, -120], k / d); },
    payday(t, k, d) { cam([2, 10, -128], [1, 9, -134], [0.5, 5.5, -152], [0.5, 5.8, -152], k / d); },
    outro(t, k, d) {
      const hx = hero.a.group.position.x, hz = hero.a.group.position.z;
      cam([hx + 1, 7.2, hz + 15], [hx + 0.3, 7, hz + 9.5], [hx, 6.2, hz], [hx, 6.4, hz], k / d);
    },
    default(t, k, d) { cam([0, 14, 60], [0, 14, 60], [0, 2, 0], [0, 2, 0], 0); },
  };
  const S = {};
  for (const [name, fn] of Object.entries(C)) {
    S[name] = (t, k, d) => {
      shot = { name, k: clamp(k / d), d };
      animateAll(t);
      fn(t, k, d);
    };
  }
  function update(t) { town.updateCars(t); }
  return { shots: S, update };
}
