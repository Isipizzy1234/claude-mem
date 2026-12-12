#!/usr/bin/env node
// Build an "In this town..." 3D short (three.js inside HyperFrames).
//
//   node build3d.mjs <episode-dir> --out <projectDir> [--audio voice.mp3] [--force-voice]
//
// <episode-dir> holds:
//   episode.json  { title, sky, voice:{id,speed}, lines:[{say, text?, shot}], yellow:[words] }
//   scene.js      ES module: export function setup(api) -> { shots: { name(t, local, dur) } }
//                 api = { THREE, scene, camera, world helpers..., street }
// Every line of narration plays over the shot named in `shot`. Captions show one
// word at a time (words in `yellow` are highlighted). All motion is a function of time.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const dir = path.resolve(args.find((a) => !a.startsWith("--")) || ".");
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const flag = (n) => args.includes(`--${n}`);
const ep = JSON.parse(fs.readFileSync(path.join(dir, "episode.json"), "utf8"));
const OUT = path.resolve(opt("out", path.join(dir, "build")));
fs.mkdirSync(path.join(OUT, "assets"), { recursive: true });

const W = 1080, H = 1920;
const r2 = (n) => Math.round(n * 100) / 100;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ---------------------------------------------------------------- voice
const lines = ep.lines.map((l, i) => ({ id: `l${i}`, text: l.say, pauseAfter: l.pauseAfter || 0 }));
const voice = { provider: "kokoro", id: "am_michael", speed: 1.1, lang: "en-us", ...(ep.voice || {}) };
const audioIn = opt("audio") ? path.resolve(opt("audio")) : null;
if (audioIn) Object.assign(voice, { provider: "recording", id: path.basename(audioIn), file: String(fs.statSync(audioIn).size) });
const hash = crypto.createHash("sha1").update(JSON.stringify({ lines, voice })).digest("hex").slice(0, 12);
const timingPath = path.join(OUT, "assets", "timing.json");
const hashPath = path.join(OUT, "assets", ".voice-hash");
if (flag("force-voice") || !fs.existsSync(hashPath) || fs.readFileSync(hashPath, "utf8") !== hash) {
  const lp = path.join(OUT, "assets", "lines.json");
  fs.writeFileSync(lp, JSON.stringify(lines, null, 1));
  const r = spawnSync(process.env.HYPERFRAMES_PYTHON || "python3", ["-I", path.join(HERE, "voice.py"), "--lines", lp, "--out-dir", path.join(OUT, "assets"),
    "--provider", voice.provider, "--voice", voice.id, "--speed", String(voice.speed), "--lang", voice.lang, ...(audioIn ? ["--audio", audioIn] : [])], { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status || 1);
  fs.writeFileSync(hashPath, hash);
} else console.error("voice: cached");
const timing = JSON.parse(fs.readFileSync(timingPath, "utf8"));
const TAIL = ep.tail ?? 1.2;
const TOTAL = r2(timing.lines[timing.lines.length - 1].end + TAIL);

// ---------------------------------------------------------------- shots = line windows
const shots = timing.lines.map((L, i) => ({
  name: ep.lines[i].shot || "default",
  start: i === 0 ? 0 : r2(L.start - 0.05),
}));
shots.forEach((s, i) => { s.end = i < shots.length - 1 ? shots[i + 1].start : TOTAL; });

// ---------------------------------------------------------------- one-word captions
const yellow = new Set((ep.yellow || []).map((w) => w.toLowerCase()));
const words = [];
timing.lines.forEach((L, i) => {
  const disp = ep.lines[i].text ? ep.lines[i].text.split(/\s+/) : null;
  const src = disp && disp.length === L.words.length ? L.words.map((w, k) => ({ ...w, text: disp[k] })) : L.words;
  for (const w of src) words.push(w);
});
const clean = (t) => t.replace(/^[“"'(]+|[”"'),.;:!?]+$/g, "");
let capHtml = "", capJs = "";
words.forEach((w, i) => {
  const next = words[i + 1];
  const start = r2(Math.max(0.05, w.start - 0.02));
  const end = r2(next && next.start - w.end < 0.45 ? next.start - 0.02 : Math.min(TOTAL, w.end + 0.25));
  const word = clean(w.text);
  if (!word) return;
  const hi = yellow.has(word.toLowerCase());
  capHtml += `<div id="w${i}" class="w${hi ? " hi" : ""}">${esc(word)}</div>\n`;
  capJs += `tl.set("#w${i}",{opacity:1,visibility:"visible"},${start});tl.fromTo("#w${i}",{scale:0.82},{scale:1,duration:0.09,ease:"back.out(2.5)",immediateRender:false},${start});tl.set("#w${i}",{opacity:0,visibility:"hidden"},${end});\n`;
});

// ---------------------------------------------------------------- sfx (whoosh on cuts)
const sfxDirs = [path.resolve(HERE, "../../media-use/audio/assets/sfx")];
const sfxDir = sfxDirs.find((d) => fs.existsSync(path.join(d, "whoosh-short.mp3")));
let audio = "";
if (sfxDir && ep.cutSfx !== false) {
  fs.mkdirSync(path.join(OUT, "assets", "sfx"), { recursive: true });
  fs.copyFileSync(path.join(sfxDir, "whoosh-short.mp3"), path.join(OUT, "assets", "sfx", "whoosh-short.mp3"));
  shots.slice(1).forEach((s, i) => {
    audio += `<audio id="cut${i}" class="clip" src="assets/sfx/whoosh-short.mp3" data-start="${r2(Math.max(0, s.start - 0.08))}" data-duration="0.6" data-track-index="${5 + (i % 2)}" data-volume="0.18"></audio>\n`;
  });
}

// ---------------------------------------------------------------- files
for (const f of ["three.module.min.js", "gsap.min.js"]) fs.copyFileSync(path.join(HERE, "vendor", f), path.join(OUT, "assets", f));
fs.copyFileSync(path.join(HERE, "town3d", "world.js"), path.join(OUT, "assets", "world.js"));
fs.copyFileSync(path.join(dir, "scene.js"), path.join(OUT, "assets", "scene.js"));

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=${W}, height=${H}" />
<title>${esc(ep.title || "In this town")}</title>
<script src="assets/gsap.min.js"></script>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${W}px; height: ${H}px; overflow: hidden; background: #000; }
  #root { position: relative; width: 100%; height: 100%; }
  #gl { position: absolute; left: 0; top: 0; width: ${W}px; height: ${H}px; }
  .w { position: absolute; left: 40px; right: 40px; top: ${ep.captionY ?? 960}px; text-align: center; font-family: Montserrat, sans-serif; font-weight: 800; font-size: ${ep.captionSize ?? 132}px; line-height: 1; color: #fff; -webkit-text-stroke: 5px #111; paint-order: stroke fill; text-shadow: 0 7px 0 rgba(0,0,0,.55), 0 0 22px rgba(0,0,0,.45); opacity: 0; visibility: hidden; }
  .w.hi { color: #ffe81a; }
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${TOTAL}" data-width="${W}" data-height="${H}">
  <canvas id="gl" width="${W}" height="${H}"></canvas>
  ${capHtml}
  <audio id="vo" class="clip" src="assets/voice.wav" data-start="0" data-track-index="4" data-volume="1"></audio>
  ${audio}
</div>
<script>
  window.__timelines = window.__timelines || {};
  const tl = gsap.timeline({ paused: true });
  ${capJs}
  tl.set({}, {}, ${TOTAL});
  window.__timelines["main"] = tl;
</script>
<script type="module">
  import * as world from "./assets/world.js";
  import { setup } from "./assets/scene.js";
  const SHOTS = ${JSON.stringify(shots)};
  const stage = world.setupStage(document.getElementById("gl"), ${W}, ${H}, ${JSON.stringify(ep.sky || "sunset")});
  const api = { ...world, ...stage };
  const ep = setup(api);
  function renderAt(t) {
    let s = SHOTS[SHOTS.length - 1];
    for (const x of SHOTS) if (t >= x.start && t < x.end) { s = x; break; }
    const fn = ep.shots[s.name] || ep.shots.default;
    if (ep.update) ep.update(t);
    fn(t, t - s.start, s.end - s.start);
    stage.renderer.render(stage.scene, stage.camera);
  }
  window.addEventListener("hf-seek", (e) => renderAt(e.detail.time));
  renderAt(0);
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, "index.html"), html);
const pj = path.join(OUT, "hyperframes.json");
if (!fs.existsSync(pj)) fs.writeFileSync(pj, JSON.stringify({ $schema: "https://hyperframes.heygen.com/schema/hyperframes.json", paths: { assets: "assets" } }, null, 2));
const meta = path.join(OUT, "meta.json");
if (!fs.existsSync(meta)) fs.writeFileSync(meta, JSON.stringify({ id: path.basename(OUT), name: ep.title || "In this town" }, null, 2));
console.error(`built ${shots.length} shots, ${words.length} caption words, ${TOTAL}s -> ${OUT}`);
