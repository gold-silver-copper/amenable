// node test/real.js LANTERN GENRE NUMBER: a whole song of Lantern's (its source in the folder LANTERN), which nobody wrote for
// this test, remixed; and beside it what is known of it, for its score says when each bar begins, its key, its parts and who leads.
// So here one sees how often the beat, the one, the key and the singer are found. Into out/real.
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { RATE } from "../remix/file.js";
import { SCALES, cleaned, listen } from "../remix/listen.js";
import { render, wavOf } from "../remix/render.js";
import { TOLD, struckOf, told } from "../remix/stems.js";
import { write } from "../remix/write.js";
import { head, measure } from "./measure.js";
import { net, partsOf } from "./net.js";
import { whole } from "./tracks.js";

const [folder, genre, number = "1", takes = "2"] = process.argv.slice(2), from = (file) => import(pathToFileURL(resolve(folder, file)));
const { default: exported } = await from(`songs/${genre}.js`), { perform, readKey, write: compose } = await from("music/song.js"), { Renderer } = await from("engine/render.js");
const made = compose(exported, `${genre}/${number}`), score = perform(made), name = `${genre}-${number}`, at = `out/real/${name}`;
const sung = score.players.findIndex((p) => /^(tune|lead|voice|sings|air|melody|talk|top|first)$/.test(p)), took = {};
/** What a score sounds like, whole or of one player alone. */
function heardOf(only = null) {
  const s = only === null ? score : { ...score, events: score.events.filter((e) => e.p === only) }, r = new Renderer(s, made), l = new Float32Array(score.frames), x = new Float32Array(score.frames);
  for (let f = 0; f < l.length; f += 48000) r.fill(l.subarray(f, Math.min(l.length, f + 48000)), x.subarray(f, Math.min(l.length, f + 48000)));
  return { l, r: x };
}
/** Ways of telling a singer that are compared (with "tell" as the last word of the command). */
const TRIES = process.argv.includes("tell") ? { "as-it-is": {}, "no-alone": { shared: 1 }, "half-shared": { shared: 0.5 }, "quarter-shared": { shared: 0.25 }, "soft-alone": { alone: [-0.2, 0.4] }, "hard-alone": { alone: [0.3, 0.7] }, "any-middle": { middle: [-2, -1] }, "soft-middle": { middle: [0.2, 0.8] }, "hard-middle": { middle: [0.85, 0.99] }, "narrow": { range: [220, 320, 5000, 7000] }, "narrow-shared": { range: [220, 320, 5000, 7000], shared: 0.4 }, "narrow-hard": { range: [220, 320, 5000, 7000], middle: [0.85, 0.99], shared: 0.4 } } : { "as-it-is": {} };
const timed = (what, f) => { const t = performance.now(), y = f(); took[what] = ((performance.now() - t) / 1000).toFixed(1); return y; };
const track = timed("song", () => heardOf()), alone = sung < 0 ? null : timed("lead", () => heardOf(sung)), full = track.l.length;
mkdirSync(at, { recursive: true });
writeFileSync(`${at}/0 the song.wav`, new Uint8Array(wavOf(track.l, track.r)));
const clean = whole(cleaned(track)), off = clean.l.byteOffset / 4, heard = timed("listening", () => whole(listen(clean)));

// ---- What was found, and what is there ----
const { meter } = score, beats = [];
for (let b = 0; b < score.bars; b++) for (let k = 0; k < meter; k++) beats.push({ f: score.at[b] + ((score.at[b + 1] - score.at[b]) * k) / meter - off, one: k === 0 });
const nearest = (all, x) => { let [a, z] = [0, all.length - 1]; while (z - a > 1) { const m = (a + z) >> 1; if (all[m] <= x) a = m; else z = m; } return Math.abs(all[a] - x) < Math.abs(all[z] - x) ? a : z; };
const own = [...heard.beats], inside = beats.filter((b) => b.f > 0 && b.f < heard.frames), errors = inside.map(({ f }) => Math.abs(own[nearest(own, f)] - f) / RATE).sort((a, b) => a - b);
// (Found half as fast, half its beats have none; twice as fast, each has one.)
const ratio = heard.bpm / score.bpm, ones = inside.filter((b) => b.one), right = ones.filter(({ f }) => { const k = nearest(own, f); return Math.abs(own[k] - f) < 0.07 * RATE && ((k - heard.first) % 4 + 4) % 4 === 0; }).length / ones.length;
const key = readKey(made.key), pcs = (tonic, scale) => new Set(scale.map((s) => (tonic + s) % 12)), theirs = pcs(key.tonic, key.scale), mine = pcs(heard.key.tonic, SCALES[heard.key.mode]);
console.log(`${name}: ${made.kind ?? ""} ${score.bpm} BPM in ${meter}, ${score.bars} bars, ${(full / RATE).toFixed(0)} s, ${made.key}; ${score.players.join(" ")}`);
console.log(`BEAT ${name} found ${heard.bpm.toFixed(1)} (x${ratio.toFixed(2)}), off by ${(1000 * errors[errors.length >> 1]).toFixed(0)} ms, 90% within ${(1000 * errors[Math.floor(0.9 * errors.length)]).toFixed(0)} ms; ones right ${(100 * right).toFixed(0)}%; sure ${heard.sure.toFixed(2)}; loop ${heard.loop}; in ${heard.meter}, it is in ${meter}`);
console.log(`KEY ${name} ${made.key} heard as ${heard.key.tonic} ${heard.key.mode} (${heard.key.sure.toFixed(2)}), ${[...theirs].filter((x) => mine.has(x)).length} of ${theirs.size} notes shared; tuned ${heard.tuning.toFixed(2)}`);
if (alone) {
  const usual = { ...TOLD };
  for (const [tried, what] of Object.entries(TRIES)) {
  Object.assign(TOLD, usual, what);
  const span = [Math.floor(heard.frames * 0.3), Math.floor(Math.min(heard.frames * 0.3 + 24 * RATE, heard.frames * 0.8))], all = timed("stems", () => whole(struckOf(clean, [span], heard))), { share } = all, lead = all.part("lead", ...span);
  let [xy, xx, yy, my, mm] = [0, 0, 0, 0, 0];
  for (let i = span[0]; i < span[1]; i++) { const x = lead[i - span[0]], y = 0.5 * (alone.l[i + off] + alone.r[i + off]), m = 0.5 * (clean.l[i] + clean.r[i]); xy += x * y; xx += x * x; yy += y * y; my += m * y; mm += m * m; }
  console.log(`LEAD ${name} ${tried} "${score.players[sung]}": what is found is like him ${(xy / Math.sqrt(xx * yy || 1)).toFixed(2)}, the whole song was ${(my / Math.sqrt(mm * yy || 1)).toFixed(2)}; found is ${(10 * Math.log10(xx / mm)).toFixed(1)} dB to the song, he is ${(10 * Math.log10(yy / mm)).toFixed(1)}; struck ${share.toFixed(2)}`);
  }
  Object.assign(TOLD, usual);
}
// ---- And the net ----
if (process.argv.includes("net")) {
  const t = performance.now(), parts = await partsOf(clean, await net()), seconds = (performance.now() - t) / 1000, kept = new Map(), pure = { vl: parts.vl.slice(), vr: parts.vr.slice() };
  whole(told(clean, heard, kept, parts));
  const beaters = score.players.map((name, p) => p).filter((p) => made.players[score.players[p]].drums), drums = beaters.length ? beaters.map((p) => heardOf(p)).reduce((a, b) => ({ l: a.l.map((x, i) => x + b.l[i]), r: a.r.map((x, i) => x + b.r[i]) })) : null;
  const old = new Map(); whole(struckOf(clean, [[0, clean.l.length]], heard, old));
  const like = (x, y) => { let [xy, xx, yy] = [0, 0, 0]; for (let i = 0; i < x.length; i += 3) { xy += x[i] * y[i]; xx += x[i] * x[i]; yy += y[i] * y[i]; } return (xy / Math.sqrt(xx * yy || 1)).toFixed(2); };
  const mid = (t, o = 0) => Float32Array.from({ length: clean.l.length }, (_, i) => 0.5 * (t.l[i + o] + t.r[i + o])), side = (m, a, b) => Float32Array.from({ length: clean.l.length }, (_, i) => { const r = m.get(Math.floor(i / 192000)), k = i - r.from; return 0.5 * r.grain * (r[a][k] + r[b][k]); }), song = mid(clean);
  if (alone) { const he = mid(alone, off); console.log(`NET ${name} "${score.players[sung]}": like him: the song ${like(song, he)}, guessed ${like(side(old, "vl", "vr"), he)}, told by the net ${like(side(kept, "vl", "vr"), he)}`); }
  // (And only where he is heard at all, half a second at a time: where he is silent, somebody else is meant to lead.)
  if (alone) {
    const he = mid(alone, off), half = RATE / 2, loud = (x, k) => { let e = 0; for (let i = k; i < Math.min(x.length, k + half); i++) e += x[i] * x[i]; return e; }, spans = [];
    for (let k = 0; k < he.length; k += half) if (loud(he, k) > 0.01 * loud(song, k) && loud(he, k) > 1e-3) spans.push(k);
    const there = (x) => { const out = new Float32Array(spans.length * half); spans.forEach((k, j) => out.set(x.subarray(k, k + half), j * half)); return out; }, own = there(he);
    console.log(`NET ${name} "${score.players[sung]}" where he sounds, ${((100 * spans.length * half) / he.length).toFixed(0)}% of it: the song ${like(there(song), own)}, guessed ${like(there(side(old, "vl", "vr")), own)}, the net alone ${like(there(song.map((_, i) => 0.5 * parts.grain * (pure.vl[i] + pure.vr[i]))), own)}, both ${like(there(side(kept, "vl", "vr")), own)}`);
  }
  if (drums) { const they = mid(drums, off); console.log(`NET ${name} drums: like them: the song ${like(song, they)}, guessed ${like(side(old, "l", "r"), they)}, told by the net ${like(side(kept, "l", "r"), they)}`); }
  console.log(`NET ${name}: ${seconds.toFixed(0)} s for ${(clean.l.length / RATE).toFixed(0)} s of song`);
}
// ---- What becomes of it ----
const db = (x) => (20 * Math.log10(Math.max(x, 1e-6))).toFixed(1), row = (what, l, r) => { const m = measure(l, r); console.log(`MIX ${`${name} ${what}`.padEnd(26)} ${m.bands.map((x) => x.toFixed(0).padStart(4)).join("")} | ${[m.level, m.punch, m.moved, m.range].map((x) => x.toFixed(1).padStart(6)).join("")}`); };
console.log(head); row("song", track.l, track.r);
console.log(`PARTS ${name} of the song: ${score.sections.map((s) => `${s.name}${s.bar}`).join(" ")}`);
const kept = new Map();
if (Number(takes)) timed("telling", () => whole(told(clean, heard, kept)));
for (let take = 1; take <= Number(takes); take++) {
  const s = write(heard, take), { l, r, meters } = timed(`take ${take}`, () => whole(render(s, heard, clean, { kept })));
  writeFileSync(`${at}/${take} take.wav`, new Uint8Array(wavOf(l, r)));
  console.log(`WAY ${name} take ${take}: ${s.tempo} BPM, sped ${s.speed.toFixed(2)}, up ${s.semis.toFixed(1)}, ${(l.length / RATE).toFixed(0)} s: ${s.scenes.map((x) => `${x.name}${x.bars}@${x.from}`).join(" ")}`);
  row(`take ${take}`, l, r);
  for (const m of meters) if (/hook|all|other|verse/.test(m.name)) console.log(`   ${m.name} track ${db(m.source)} drums ${db(m.drums)} bass ${db(m.bass)} low ${db(m.low)}; clear ${db(m.clear.source)} ${db(m.clear.drums)}`);
}
console.log("TIME", name, JSON.stringify(took));
process.exit(0);
