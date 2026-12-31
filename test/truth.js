// node test/truth.js LANTERN GENRE NUMBER [WAY...]: a whole song of Lantern's (its source in the folder LANTERN), whose every note is written down, learnt by ear and compared
// with what is written; and remixed. WAY: `guess` (no net), `net`, `known` (its true voice and drums: what the ear could do at best), `takes=2`, `keep` (WAVs into out/).
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { arrange } from "../band/arrange.js";
import { play } from "../band/play.js";
import { KINDS } from "../ear/chords.js";
import { hear } from "../ear/hear.js";
import { RATE } from "../ear/file.js";
import { clicks, measured, row } from "./ears.js";
import { Renderer as Mine } from "../engine/render.js";
import { net, partsOf } from "./net.js";
import { wavFile } from "./tracks.js";

const [folder, genre, number = "1", ...ways] = process.argv.slice(2), from = (file) => import(pathToFileURL(resolve(folder, file)));
const { default: exported } = await from(`songs/${genre}.js`), { perform, readKey, write } = await from("music/song.js"), { Renderer } = await from("engine/render.js");
const made = write(exported, `${genre}/${number}`), score = perform(made), name = `${genre}-${number}`, takes = Number(ways.find((w) => w.startsWith("takes="))?.slice(6) ?? 1);
const LEADS = /^(tune|lead|voice|sings|air|melody|talk|top|first|her|high)$/, sung = score.players.findIndex((p) => LEADS.test(p)), beaters = score.players.map((_, p) => p).filter((p) => made.players[score.players[p]].drums);
function heardOf(only = null) {
  const s = only === null ? score : { ...score, events: score.events.filter((e) => only.includes(e.p)) }, r = new Renderer(s, made), l = new Float32Array(score.frames), x = new Float32Array(score.frames);
  for (let f = 0; f < l.length; f += 48000) r.fill(l.subarray(f, Math.min(l.length, f + 48000)), x.subarray(f, Math.min(l.length, f + 48000)));
  return { l, r: x };
}
const track = heardOf(), mod = (x, n) => ((x % n) + n) % n, seconds = track.l.length / RATE;
console.log(`SONG ${name}: ${score.bpm} BPM in ${score.meter}, ${seconds.toFixed(0)} s, ${made.key}; ${score.players.join(" ")}; leads: ${score.players[sung] ?? "nobody"}`);

/** What is right of what was heard. */
function judged(h, way) {
  const beats = []; for (let b = 0; b < score.bars; b++) for (let k = 0; k < score.meter; k++) beats.push({ f: score.at[b] + ((score.at[b + 1] - score.at[b]) * k) / score.meter, one: k === 0 });
  const near = (all, x) => { let [a, z] = [0, all.length - 1]; while (z - a > 1) { const m = (a + z) >> 1; if (all[m] <= x) a = m; else z = m; } return Math.abs(all[a] - x) < Math.abs(all[z] - x) ? a : z; };
  // (Found twice as fast, each beat has one; half as fast, every other: what is asked of ours is to lie on one of theirs, or half way.)
  const grid = beats.flatMap((b, i) => (beats[i + 1] ? [b.f, (b.f + beats[i + 1].f) / 2] : [b.f])), errors = [...h.beats].filter((f) => f > 0 && f < beats.at(-1).f).map((f) => Math.abs(grid[near(grid, f)] - f) / RATE).sort((a, b) => a - b), own = [...h.beats];
  const ones = beats.filter((b) => b.one), right = ones.filter(({ f }) => { const k = near(own, f); return Math.abs(own[k] - f) < 0.06 * RATE && h.place[k] === 0; }).length / ones.length, exact = beats.map((b) => b.f), onBeat = [...h.beats].filter((f) => f > 0 && f < beats.at(-1).f && Math.abs(exact[near(exact, f)] - f) < 0.05 * RATE).length / errors.length;
  console.log(`BEAT ${name} ${way}: ${h.bpm.toFixed(1)} (x${(h.bpm / score.bpm).toFixed(2)}), off ${(1000 * errors[errors.length >> 1]).toFixed(0)} ms, 90% within ${(1000 * errors[Math.floor(0.9 * errors.length)]).toFixed(0)}; on a beat ${(100 * onBeat).toFixed(0)}%, ones ${(100 * right).toFixed(0)}%; in ${h.meter} (is ${score.meter}); grid ${h.grid}; sure ${h.sure.beat.toFixed(2)} ${h.sure.bars.toFixed(2)}; 4/3 ${h.against.map((x) => x.toFixed(2)).join(" ")}`);
  const key = readKey(made.key), theirs = new Set(key.scale.map((s) => mod(key.tonic + s, 12))), mine = h.key.scale.map((s) => mod(h.key.tonic + s, 12));
  // What sounds in each of our beats, by the score: how long each of the twelve.
  const pitched = score.events.filter((e) => e.midi !== undefined && !beaters.includes(e.p)), sounds = Array.from({ length: h.beats.length - 1 }, () => new Float64Array(12)), lows = sounds.map(() => [99, 0]);
  for (const e of pitched) for (let i = Math.max(0, near(own, e.f) - 1); i < sounds.length && own[i] < e.f + e.n; i++) { const t = Math.min(own[i + 1], e.f + e.n) - Math.max(own[i], e.f); if (t > 0) { sounds[i][mod(Math.round(e.midi), 12)] += (t / (own[i + 1] - own[i])) * (e.p === sung ? 0.4 : 1); if (t > 0.3 * (own[i + 1] - own[i]) && e.midi < lows[i][0]) lows[i] = [e.midi, 1]; } }
  const chordy = (least) => { let [good, all, root, many] = [0, 0, 0, 0]; h.chords.forEach((c, i) => { if (c.sure < least) return; const s = sounds[i], total = Math.max(...s); if (!(total > 0.2)) return; many++; for (const n of KINDS[c.kind].notes.slice(0, 3)) { all++; if (s[mod(c.root + n, 12)] > 0.12) good++; } if (lows[i][1] && mod(Math.round(lows[i][0]), 12) === c.root) root++; }); return `${(100 * good / (all || 1)).toFixed(0)}% of notes there, root ${(100 * root / (many || 1)).toFixed(0)}% (${(100 * many / sounds.length).toFixed(0)}% of beats)`; };
  console.log(`CHORDS ${name} ${way}: key ${h.key.name} (${h.key.sure.toFixed(2)}), ${mine.filter((x) => theirs.has(x)).length} of ${theirs.size} shared; all: ${chordy(0)}; sure: ${chordy(0.33)}; surest: ${chordy(0.6)}; tuning ${h.tuning.toFixed(2)}`);
  if (sung >= 0) {
    const lead = score.events.filter((e) => e.p === sung && e.midi !== undefined), cell = (c) => { const b = Math.floor(c / h.grid), a = own[Math.min(b, own.length - 2)], z = own[Math.min(b, own.length - 2) + 1]; return a + ((z - a) * (c - b * h.grid)) / h.grid; };
    const share = (notes) => { let [good, class_, any, all, heard] = [0, 0, 0, 0, 0]; for (const e of notes) for (let c = e.at; c < e.at + e.long; c++) { const f = (cell(c) + cell(c + 1)) / 2, there = lead.filter((x) => x.f - 1500 <= f && x.f + x.n + 1500 > f); all++; if (there.length) any++; if (sounds[Math.min(sounds.length - 1, Math.floor(c / h.grid))][mod(e.midi, 12)] > 0.08) heard++; if (there.some((x) => Math.abs(x.midi - e.midi) < 0.7)) good++; if (there.some((x) => Math.abs(mod(x.midi - e.midi + 6, 12) - 6) < 0.7)) class_++; } return `${(100 * good / (all || 1)).toFixed(0)}% right, ${(100 * class_ / (all || 1)).toFixed(0)}% but for the octave, in the band ${(100 * heard / (all || 1)).toFixed(0)}%, he sings in ${(100 * any / (all || 1)).toFixed(0)}% (${notes.length} notes)`; };
    console.log(`TUNE ${name} ${way} "${score.players[sung]}" (${lead.length} notes): all ${share(h.tune)}; played ${share(h.tune.filter((e) => e.sure >= 0.42))}; surest ${share(h.tune.filter((e) => e.sure >= 0.75))}; sure ${h.sure.tune.toFixed(2)}; sung ${h.sung}`);
  }
  const { hook, verse, other } = h.form; console.log(`FORM ${name} ${way}: ${h.form.letters.join("")}; hook ${hook.bar} (${hook.score.toFixed(2)}) verse ${verse.bar} other ${other.bar}; theirs: ${score.sections.map((s) => `${s.name || "·"}${s.bar}`).join(" ")}`);
}
mkdirSync("out", { recursive: true });
const save = async (file, l, r) => { if (ways.includes("keep")) writeFileSync(`out/${file}.wav`, new Uint8Array(await wavFile([l, r]).arrayBuffer())); };
if (ways.includes("net") || ways.includes("keep")) await save(`${name} 0`, track.l, track.r);
for (const way of ways.filter((w) => ["guess", "net", "known"].includes(w))) {
  let t = performance.now();
  const parts = way === "guess" ? null : way === "known" ? { voice: sung >= 0 ? heardOf([sung]) : heardOf([]), drums: heardOf(beaters) } : await partsOf(track, await net());
  if (way === "net") console.log(`NET ${name}: ${((performance.now() - t) / 1000).toFixed(0)} s`);
  t = performance.now();
  const h = hear(track, parts);
  console.log(`TIME ${name} ${way}: heard in ${((performance.now() - t) / 1000).toFixed(1)} s, a song of ${seconds.toFixed(0)}`);
  judged(h, way);
  for (let seed = 1; seed <= takes; seed++) {
    t = performance.now();
    const a = arrange(h, seed), out = await play(a);
    console.log(`TIME ${name} ${way} take ${seed}: ${((performance.now() - t) / 1000).toFixed(1)} s`);
    console.log(row(`${name} ${way} ${seed}`, measured(out.l, out.r, a.tempo)));
    { const sc = out.score, where = new Map(); for (const i of clicks(out.l)) { const k = sc.sections.findLastIndex((x) => x.f <= i), near = sc.events.filter((e) => Math.abs(e.f - i) < 60 || Math.abs(e.f + e.n - i) < 60).map((e) => sc.players[e.p] + (e.tape ? "*" : "")); const key = `${a.sections[k]?.kind}${a.sections[k]?.scene} ${[...new Set(near)].join("+") || "nobody"}`; where.set(key, (where.get(key) ?? 0) + 1); } const many = [...where.values()].reduce((x, y) => x + y, 0), whose = [];
      // (Who makes them: each by himself.)
      if (many > 12) for (let p = 0; p < sc.players.length; p++) { const own = { ...sc, events: sc.events.filter((e) => e.p === p) }; if (!own.events.length) continue; const r = new Mine(own, a.made), x = new Float32Array(sc.frames), y = new Float32Array(sc.frames); for (let f = 0; f < x.length; f += RATE) r.fill(x.subarray(f, Math.min(x.length, f + RATE)), y.subarray(f, Math.min(x.length, f + RATE))); const k = clicks(x); if (k.length) whose.push(`${sc.players[p]} (${a.seats[sc.players[p]] ?? "tape"}) x${k.length} from ${(k[0] / RATE).toFixed(3)}`); }
      if (where.size) console.log(`CLICKS ${name} ${way} ${seed} by: ${whose.join(", ")}; in the song itself ${clicks(track.l).length}`); if (where.size) console.log(`CLICKS ${name} ${way} ${seed}: ${[...where].map(([k, v]) => `${k} x${v}`).join(", ")}`); }

    const lv = out.score.sections.map((s, i) => { let e = 0; for (let k = s.f; k < Math.min(out.l.length, s.f + s.n); k++) e += out.l[k] ** 2 + out.r[k] ** 2; return `${a.sections[i].kind}${a.sections[i].scene}:${(10 * Math.log10(e / 2 / Math.max(1, s.n) + 1e-9)).toFixed(0)}`; });
    console.log(`SCENES ${name} ${way} ${seed}: ${lv.join(" ")}`);
    console.log(a.notes.map((x) => `   ${x}`).join("\n"));
    await save(`${name} ${way} ${seed}`, out.l, out.r);
  }
}
process.exit(0);
