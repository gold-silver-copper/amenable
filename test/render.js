// node test/render.js LANTERN SEEDS [net|parts] SONG...: whole performances, measured, into out/. A SONG is `trap/3` of Lantern's, or one of tracks.js by its name. `net` has the net
// tell the voice from the band; `parts` takes both from Lantern, who knows; without either nobody tells them apart.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { performed } from "../bakeoff.js";
import { glance, whole } from "../ears/glance.js";
import { study } from "../ears/study.js";
import { compared, lantern } from "./lantern.js";
import { likeness, looks, row, songIn } from "./measure.js";
import * as tracks from "./tracks.js";

const [folder, seeds, how, ...names] = process.argv.slice(2), KEYS = "C C# D D# E F F# G G# A A# B".split(" ");
/** One of tracks.js, with its beats in samples. */
function made(name) { const s = tracks[name](), beats = s.beats?.map((b) => b * 48000); return { name, ...s, beats, ones: beats?.filter((_, i) => i % 4 === 0) }; }
mkdirSync("out", { recursive: true });
let bad = 0;
for (const named of names) {
  const song = named.includes("/") ? await lantern(folder, ...named.split("/")) : made(named), seconds = song.l.length / 48000, name = song.name;
  let t = performance.now(), known = whole(glance(song)); const first = performance.now() - t; Object.assign(known, whole(study(song, known))); const second = performance.now() - t - first;
  if (song.beats) { const c = compared(known, song); console.log(`BEAT ${name.padEnd(16)} ${song.bpm.toFixed(1)} found ${known.bpm.toFixed(2)} (x${c.ratio.toFixed(2)}) ${known.machine ? "machine" : "by hand"} late ${c.late.toFixed(0)} ms, off ${c.off.toFixed(0)}, 90% within ${c.wide.toFixed(0)}; in ${known.meter} (is ${song.meter ?? 4}; ${known.threes.toFixed(2)} against ${known.fours.toFixed(2)}), ones ${(100 * c.ones).toFixed(0)}% | key ${song.said ?? "a minor"}: ${KEYS[known.key.tonic]} ${known.key.mode} | parts ${known.parts.map((p) => p.bar).join(" ")} hook ${known.hook} | glance ${first.toFixed(0)} ms, study ${second.toFixed(0)} ms`); }
  let parts = null;
  if (how === "parts" && song.parts) parts = song.parts();
  if (how === "net") { const { net } = await import("./net.js"), { GRAIN, apart } = await import("../ears/parts.js"); t = performance.now(); const p = await apart(song, await net()); parts = { voice: { l: p.vl, r: p.vr }, drums: { l: p.dl, r: p.dr }, grain: GRAIN }; console.log(`NET ${name}: ${((performance.now() - t) / 1000).toFixed(0)} s for ${seconds.toFixed(0)} s`); }
  const seen = [], own = looks(song); { let e = 0; for (let i = 0; i < song.l.length; i += 7) e += song.l[i] ** 2; const g = 0.14 / Math.sqrt((7 * e) / song.l.length), copy = { l: song.l.map((x) => Math.max(-1, Math.min(1, x * g))), r: song.r.map((x) => Math.max(-1, Math.min(1, x * g))) }; row(`${name} itself`, copy, [{ f: 0, n: song.l.length, S: 16, first: 0, step: 6000, events: [], drawn: { song: [], voice: [] } }]); }
  for (let seed = 1; seed <= Number(seeds); seed++) {
    t = performance.now();
    const concert = performed(song, { parts, seed }), took = (performance.now() - t) / 1000, sound = concert.read(0, concert.frames), { s, known: k } = concert.mind, m = concert.stage.meters;
    seen.push(row(`${name} ${seed}`, sound, concert.bars));
    const like = songIn(seen.at(-1), own, concert.bars, s.semis), bus = ["song", "voice", "drums", "bass"].map((b) => `${b} ${(10 * Math.log10(m[b] / m.n + 1e-9)).toFixed(0)}`).join(" ");
    console.log(`  ${s.tempo.toFixed(1)} BPM (x${s.per}), ${s.semis.toFixed(1)} st, "${s.course}" | ${took.toFixed(1)} s for ${seconds.toFixed(0)} s of song | notes like their place ${like.same.toFixed(2)}, like another ${like.other.toFixed(2)} | ${bus} | ${k.sings ? `sings ${k.lines.length} lines, ${k.syllables.length} syllables` : "no singer"}`);
    console.log(`  ${concert.bars.filter((b, i, all) => b.scene && (b.scene !== all[i - 1]?.scene || b.says)).map((b) => `${(b.f / 48000).toFixed(0)}:${b.scene}:${b.says}`).join(" | ").slice(0, 1500)}`);
    if (took > seconds) bad++;
    const wav = `out/${name}-${seed}${how === "none" ? "" : `-${how}`}.wav`; writeFileSync(wav, new Uint8Array(concert.file()));
    try { execFileSync("ffmpeg", ["-v", "error", "-y", "-i", wav, "-b:a", "160k", wav.replace(".wav", ".mp3")]); execFileSync("ffmpeg", ["-v", "error", "-y", "-i", wav, "-lavfi", "showspectrumpic=s=1800x500:legend=0:scale=log:fscale=log:drange=70", wav.replace(".wav", ".png")]); execFileSync("rm", [wav]); } catch { /* (Then it stays a WAV.) */ }
  }
  for (let a = 0; a < seen.length; a++) for (let b = a + 1; b < seen.length; b++) console.log(`LIKE ${name} ${a + 1} and ${b + 1}: ${likeness(seen[a], seen[b]).toFixed(2)}`);
}
process.exit(bad ? 1 : 0);
