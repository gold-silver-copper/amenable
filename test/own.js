// node test/own.js [hear] OUT FILE...: songs somebody has on his own disk, remixed there, and what is suspicious about each. Of these nobody
// knows the right answer, so it asks other things: do the found beats fall where something is struck, is a drop where the song is loud, is
// the singer still there, is there a hole or a click. They stay on that disk: nothing of them is for a repository or a runner.
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { openAsBlob } from "node:fs";
import { basename, join } from "node:path";
import { RATE, readWav } from "../remix/file.js";
import { cleaned, listen } from "../remix/listen.js";
import { render, wavOf } from "../remix/render.js";
import { told } from "../remix/stems.js";
import { write } from "../remix/write.js";
import { measure } from "./measure.js";
import { whole } from "./tracks.js";

// (With "hear" as the first word they are only listened to.)
const only = process.argv[2] === "hear", [out, ...files] = process.argv.slice(only ? 3 : 2), NOTES = "C C# D Eb E F F# G Ab A Bb B".split(" "), mean = (all) => all.reduce((a, b) => a + b, 0) / Math.max(1, all.length);
const rms = (x, a, b) => { let e = 0; for (let i = Math.max(0, Math.floor(a)); i < Math.min(x.length, b); i++) e += x[i] * x[i]; return Math.sqrt(e / Math.max(1, b - a)); }, db = (x) => 20 * Math.log10(Math.max(x, 1e-6));
for (const file of files) {
  const name = basename(file).replace(/\.\w+$/, "").replace(/[^\p{L}\p{N} -]+/gu, "_").slice(0, 60), at = join(out, name), t0 = performance.now();
  mkdirSync(at, { recursive: true });
  const wav = join(at, "decoded.wav"), { status, stderr } = spawnSync("ffmpeg", ["-v", "error", "-nostdin", "-y", "-i", file, "-map", "0:a:0", "-t", "480", "-ar", "48000", "-ac", "2", wav]);
  if (status) { console.log(`SONG ${name}: cannot be decoded: ${stderr}`); continue; }
  try {
    const clean = whole(cleaned(await readWav(await openAsBlob(wav)))), kept = new Map(), heard = whole(listen(clean)), t1 = performance.now();
    if (only) heard.sung = heard.loud; else whole(told(clean, heard, kept));
    const { beats } = heard, gaps = Array.from({ length: beats.length - 1 }, (_, i) => beats[i + 1] - beats[i]), pace = [...gaps].sort((a, b) => a - b), usual = pace[pace.length >> 1], astray = gaps.filter((g) => Math.abs(g / usual - 1) > 0.06).length / gaps.length;
    const on = mean(Array.from(heard.struck).filter((_, c) => c % 4 === 0)), off = mean(Array.from(heard.struck).filter((_, c) => c % 4 !== 0)), sung = mean(Array.from(heard.sung, (x) => x * x)) / mean(Array.from(heard.loud, (x) => x * x));
    console.log(`\nSONG ${name}: ${(heard.frames / RATE).toFixed(0)} s, ${heard.bpm.toFixed(2)} BPM in ${heard.meter}, sure ${heard.sure.toFixed(2)}, ${(100 * astray).toFixed(0)}% of beats astray, on the beat ${on.toFixed(2)} and off it ${off.toFixed(2)}; ${NOTES[heard.key.tonic]} ${heard.key.mode} (${heard.key.sure.toFixed(2)}), tuned ${heard.tuning.toFixed(2)}; sung ${db(Math.sqrt(sung)).toFixed(1)} dB; heard in ${((t1 - t0) / 1000).toFixed(0)} s`);
    const m0 = measure(clean.l, clean.r);
    console.log(`  song   bands ${m0.bands.map((x) => x.toFixed(0)).join(" ")} | punch ${m0.punch.toFixed(1)} moved ${m0.moved.toFixed(1)} range ${m0.range.toFixed(1)}`);
    if (only) { const s = write(heard, 1); console.log(`  way ${s.tempo} sped ${s.speed.toFixed(2)}: ${s.scenes.map((x) => `${x.name}${x.bars}@${x.from}`).join(" ")}`); rmSync(at, { recursive: true, force: true }); }
    for (const take of only ? [] : [1]) {
      const t2 = performance.now(), s = write(heard, take), { l, r, meters } = whole(render(s, heard, clean, { kept })), m = measure(l, r);
      writeFileSync(join(at, `take ${take}.wav`), new Uint8Array(wavOf(l, r)));
      const holes = []; for (let k = 0; k + RATE < l.length - 3 * RATE; k += RATE / 2) if (rms(l, k, k + RATE) < 0.01) holes.push((k / RATE).toFixed(0));
      const parts = s.scenes.map((x) => ({ ...x, was: db(rms(clean.l, heard.at(4 * x.from), heard.at(4 * x.from + 16))) })), top = Math.max(...parts.map((p) => p.was));
      console.log(`  take ${take}: ${s.tempo} BPM, sped ${s.speed.toFixed(2)}, up ${s.semis.toFixed(1)}, ${(l.length / RATE).toFixed(0)} s in ${((performance.now() - t2) / 1000).toFixed(0)} s; bands ${m.bands.map((x) => x.toFixed(0)).join(" ")} | punch ${m.punch.toFixed(1)} moved ${m.moved.toFixed(1)} range ${m.range.toFixed(1)}; holes ${holes.join(" ") || "none"}`);
      console.log(`    way: ${parts.map((p, i) => `${p.name}${p.bars}@${p.from}(${(p.was - top).toFixed(0)};${db(meters[i].source).toFixed(0)}/${db(meters[i].drums).toFixed(0)}/${db(Math.hypot(meters[i].bass, meters[i].low)).toFixed(0)})`).join(" ")}`);
    }
  } catch (error) { console.log(`SONG ${name}: FAILS ${error.stack}`); }
  rmSync(wav, { force: true });
}
