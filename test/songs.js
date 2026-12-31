// node test/songs.js LANTERN GENRE NUMBER SEEDS [told|guessed|net]: a whole song of Lantern's (its source in the folder LANTERN), which nobody wrote for this test, remixed. Its score says where its
// beats are, so here one sees whether they were found; and its players can be heard alone, so its voice and its drums can be told apart truly ("told"), by the net ("net"), or not at all.
// Into out/songs: the song and its remixes as WAV, and what an ear would notice of them in numbers.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { take } from "../bakeoff.js";
import { listen } from "../listen/index.js";
import { RATE } from "../net/file.js";
import { wav } from "../page/wav.js";
import { balance, measured, shared, whole as unbroken } from "./measure.js";
import { whole } from "./tracks.js";

const [folder, genre, number = "1", seeds = "2", how = "told"] = process.argv.slice(2), from = (file) => import(pathToFileURL(resolve(folder, file)));
const { default: exported } = await from(`songs/${genre}.js`), { perform, write: compose } = await from("music/song.js"), { Renderer } = await from("engine/render.js");
const made = compose(exported, `${genre}/${number}`), score = perform(made), name = `${genre}-${number}`, at = "out/songs";
const isDrum = (p) => !!made.players[score.players[p]].drums, isLead = (p) => /^(tune|lead|voice|sings|air|melody|talk|top|first|singer|choir)$/.test(score.players[p]);
const heardOf = (which) => { const s = { ...score, events: score.events.filter((e) => which(e.p)) }, r = new Renderer(s, made), l = new Float32Array(score.frames), x = new Float32Array(score.frames); for (let f = 0; f < l.length; f += RATE) r.fill(l.subarray(f, Math.min(l.length, f + RATE)), x.subarray(f, Math.min(l.length, f + RATE))); return { l, r: x }; };
mkdirSync(at, { recursive: true });
const track = heardOf(() => true), seconds = track.l.length / RATE;
let parts = null;
if (how === "told") parts = { voice: heardOf(isLead), drums: heardOf(isDrum) };
if (how === "net") { const { net, partsOf } = await import("./net.js"), t = performance.now(); parts = await partsOf(track, await net()); console.log(`NET ${name}: ${((performance.now() - t) / 1000).toFixed(0)} s for ${seconds.toFixed(0)} s`); }
writeFileSync(`${at}/${name} 0 song.wav`, new Uint8Array(wav(track.l, track.r)));

let t = performance.now();
const heard = whole(listen(track, parts)), listening = (performance.now() - t) / 1000;
const beats = [];
for (let b = 0; b < score.bars; b++) for (let k = 0; k < score.meter; k++) beats.push({ f: score.at[b] + ((score.at[b + 1] - score.at[b]) * k) / score.meter, one: k === 0 });
const off = (all, x) => { let [a, z] = [0, all.length - 1]; while (z - a > 1) { const m = (a + z) >> 1; if (all[m] <= x) a = m; else z = m; } return Math.min(Math.abs(all[a] - x), Math.abs(all[z] - x)); };
const halves = [...heard.beats].flatMap((b, i, all) => [b, (b + (all[i + 1] ?? b + 24000)) / 2]), grid = heard.bpm < 0.7 * score.bpm ? halves : heard.beats, errors = beats.map(({ f }) => (1000 * off(grid, f)) / RATE).sort((a, b) => a - b), ones = heard.ones.map((b) => heard.beats[b]), right = beats.filter((b) => b.one).map(({ f }) => off(ones, f) < 0.05 * RATE), kinds = {};
for (const a of heard.atoms) kinds[a.kind] = (kinds[a.kind] ?? 0) + 1;
console.log(`HEARD ${name} (${how}): ${score.bpm} BPM in ${score.meter}, ${made.key}, ${seconds.toFixed(0)} s, players ${score.players.join(" ")}`);
console.log(`  heard ${heard.bpm.toFixed(2)} BPM in ${heard.meter} (x${(heard.bpm / score.bpm).toFixed(3)}), ${heard.keys.name}; beats half within ${errors[errors.length >> 1].toFixed(0)} ms, 90% within ${errors[Math.floor(0.9 * errors.length)].toFixed(0)}; ones right ${((100 * right.filter(Boolean).length) / right.length).toFixed(0)}%; sung ${heard.sung}; in ${listening.toFixed(1)} s`);
console.log(`  ${heard.atoms.length} atoms ${JSON.stringify(kinds)}`);
const bands = (what, x) => console.log(`BANDS ${what.padEnd(24)} ${balance(x).map((v) => v.toFixed(0).padStart(4)).join("")}`);
bands(`${name} song`, track);
let last = null;
for (const seed of seeds.split(",").map(Number)) {
  t = performance.now();
  const { l, r, notes, score: s, levels } = whole(take(heard, seed)), took = (performance.now() - t) / 1000, m = measured({ l, r }, s.bpm);
  writeFileSync(`${at}/${name} ${seed} remix.wav`, new Uint8Array(wav(l, r)));
  console.log(`REMIX ${name} seed ${seed}: ${(l.length / RATE).toFixed(0)} s in ${took.toFixed(1)} s; level ${m.level.toFixed(1)}, contrast ${m.contrast.toFixed(1)}, peak ${m.peak.toFixed(2)}, beat ${m.beat.toFixed(2)} at ${m.off.toFixed(0)} ms, tears ${m.clicks} (${m.strokes} on strokes), holes ${m.holes} (${m.longest.toFixed(2)} s), song whole ${unbroken(s).toFixed(2)}${last ? `, shares ${shared(last, s).toFixed(2)} with the last` : ""}`);
  bands(`${name} seed ${seed}`, { l, r });
  console.log(notes.split("\n").map((x) => `    ${x}`).join("\n"));
  console.log(levels.map(({ name, goal, found, all }) => `    ${name.padEnd(7)} goal ${goal.toFixed(1)} was ${all.toFixed(1)}  ${Object.entries(found).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(" ")}`).join("\n"));
  last = s;
}
process.exit(0);
