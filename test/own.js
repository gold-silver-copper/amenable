// node test/own.js [hear] OUT FILE...: songs somebody has on his own disk, remixed there, and what is suspicious about each. Of these nobody
// knows the right answer, so it asks other things: do the found beats fall where something is struck, is a drop where the song is loud, is
// the singer still there, is there a hole or a click. They stay on that disk: nothing of them is for a repository or a runner.
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { openAsBlob } from "node:fs";
import { basename, join } from "node:path";
import { RATE, readWav } from "../remix/file.js";
import { cleaned, like, listen } from "../remix/listen.js";
import { render, wavOf } from "../remix/render.js";
import { told } from "../remix/stems.js";
import { write } from "../remix/write.js";
import { measure } from "./measure.js";
import { net, partsOf } from "./net.js";
import { whole } from "./tracks.js";

// (With "hear" as the first word they are only listened to; with "check" they are remixed and nothing is kept but what is said of them.)
const only = process.argv[2] === "hear", check = process.argv[2] === "check", [out, ...files] = process.argv.slice(only || check ? 3 : 2), NOTES = "C C# D Eb E F F# G Ab A Bb B".split(" "), mean = (all) => all.reduce((a, b) => a + b, 0) / Math.max(1, all.length);
const rms = (x, a, b) => { let e = 0; for (let i = Math.max(0, Math.floor(a)); i < Math.min(x.length, b); i++) e += x[i] * x[i]; return Math.sqrt(e / Math.max(1, b - a)); }, db = (x) => 20 * Math.log10(Math.max(x, 1e-6));
// (With GUESS=1 the band is taken apart without the net, as where that cannot be had.)
const run = only || process.env.GUESS ? null : await net();
for (const file of files) {
  const name = basename(file).replace(/\.\w+$/, "").replace(/[^\p{L}\p{N} -]+/gu, "_").slice(0, 60), at = join(out, name), t0 = performance.now();
  mkdirSync(at, { recursive: true });
  const wav = join(at, "decoded.wav"), { status, stderr } = spawnSync("ffmpeg", ["-v", "error", "-nostdin", "-y", "-i", file, "-map", "0:a:0", "-t", "480", "-ar", "48000", "-ac", "2", wav]);
  if (status) { console.log(`SONG ${name}: cannot be decoded: ${stderr}`); continue; }
  try {
    const clean = whole(cleaned(await readWav(await openAsBlob(wav)))), kept = new Map(), heard = whole(listen(clean)), t1 = performance.now();
    if (only) heard.sung = heard.loud; else whole(told(clean, heard, kept, run && await partsOf(clean, run)));
    const { beats } = heard, gaps = Array.from({ length: beats.length - 1 }, (_, i) => beats[i + 1] - beats[i]), pace = [...gaps].sort((a, b) => a - b), usual = pace[pace.length >> 1], astray = gaps.filter((g) => Math.abs(g / usual - 1) > 0.06).length / gaps.length;
    const on = mean(Array.from(heard.struck).filter((_, c) => c % 4 === 0)), off = mean(Array.from(heard.struck).filter((_, c) => c % 4 !== 0)), sung = mean(Array.from(heard.sung, (x) => x * x)) / mean(Array.from(heard.loud, (x) => x * x));
    console.log(`\nSONG ${name}: ${(heard.frames / RATE).toFixed(0)} s, ${heard.bpm.toFixed(2)} BPM in ${heard.meter}, sure ${heard.sure.toFixed(2)}, ${(100 * astray).toFixed(0)}% of beats astray, on the beat ${on.toFixed(2)} and off it ${off.toFixed(2)}; ${NOTES[heard.key.tonic]} ${heard.key.mode} (${heard.key.sure.toFixed(2)}), tuned ${heard.tuning.toFixed(2)}; deep ${heard.deep.toFixed(1)}; sung ${db(Math.sqrt(sung)).toFixed(1)} dB; heard in ${((t1 - t0) / 1000).toFixed(0)} s`);
    // Where a song turns is nearly always the beginning of a bar. By its loudness (listen.js goes by that itself), and by its notes, which nobody told it: do its turns fall on the found one?
    const loud = (a, b) => { let e = 1e-6; for (let c = 4 * a; c < 4 * b; c++) e += (heard.loud[c] ?? 0) ** 2; return 10 * Math.log10(e); }, notes = (a, b) => { const v = new Float32Array(12); for (let k = a; k < b; k++) for (let i = 0; i < 12; i++) v[i] += heard.chroma[k]?.[i] ?? 0; return v; };
    for (const [what, far, least] of [["LOUD", (b) => Math.abs(loud(b, b + 8) - loud(b - 8, b)), 2], ["NOTES", (b) => 1 - like(notes(b, b + 8), notes(b - 8, b)), 0.05]]) {
      const turns = Array.from({ length: Math.max(0, beats.length - 17) }, (_, i) => [far(i + 8), i + 8]), on1 = [0, 0, 0, 0];
      const peaks = turns.filter(([x], i) => x > least && turns.slice(Math.max(0, i - 6), i + 7).every(([y]) => y <= x)).sort((x, y) => y[0] - x[0]).slice(0, 12);
      for (const [, b] of peaks) on1[(((b - heard.first) % 4) + 4) % 4]++;
      console.log(`  ${what} ${name}: ${on1.join(" ")}`);
    }
    const m0 = measure(clean.l, clean.r);
    console.log(`  song   bands ${m0.bands.map((x) => x.toFixed(0)).join(" ")} | punch ${m0.punch.toFixed(1)} moved ${m0.moved.toFixed(1)} range ${m0.range.toFixed(1)}`);
    if (only) { const s = write(heard, 1); console.log(`  way ${s.tempo} sped ${s.speed.toFixed(2)}: ${s.scenes.map((x) => `${x.name}${x.bars}@${x.from}`).join(" ")}`); rmSync(at, { recursive: true, force: true }); }
    for (const take of only ? [] : (process.env.TAKES ?? "1").split(" ").map(Number)) {
      const t2 = performance.now(), s = write(heard, take), { l, r, meters, lift } = whole(render(s, heard, clean, { kept })), m = measure(l, r);
      if (!check) writeFileSync(join(at, `take ${take} ${s.called}.wav`), new Uint8Array(wavOf(l, r)));
      const holes = []; for (let k = 0; k + RATE < l.length - 3 * RATE; k += RATE / 2) if (rms(l, k, k + RATE) < 0.01) holes.push((k / RATE).toFixed(0));
      const parts = s.scenes.map((x) => ({ ...x, was: db(rms(clean.l, heard.at(4 * x.from), heard.at(4 * x.from + 16))) })), top = Math.max(...parts.map((p) => p.was));
      console.log(`  take ${take}: ${s.called}, ${s.tempo} BPM, sped ${s.speed.toFixed(2)}, up ${s.semis.toFixed(1)}, ${(l.length / RATE).toFixed(0)} s in ${((performance.now() - t2) / 1000).toFixed(0)} s; bands ${m.bands.map((x) => x.toFixed(0)).join(" ")} | punch ${m.punch.toFixed(1)} moved ${m.moved.toFixed(1)} range ${m.range.toFixed(1)}; lifted ${lift.toFixed(1)}; holes ${holes.join(" ") || "none"}`);
      console.log(`    way: ${parts.map((p, i) => `${p.name}${p.bars}@${p.from}(${(p.was - top).toFixed(0)};${db(meters[i].source).toFixed(0)}/${db(meters[i].drums).toFixed(0)}/${db(Math.hypot(meters[i].bass, meters[i].low)).toFixed(0)})`).join(" ")}`);
    }
  } catch (error) { console.log(`SONG ${name}: FAILS ${error.stack}`); }
  rmSync(wav, { force: true });
  if (check) rmSync(at, { recursive: true, force: true });
}
process.exit(0);
