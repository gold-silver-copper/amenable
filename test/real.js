// node test/real.js LANTERN GENRE NUMBER: a whole song of Lantern's (its source in the folder LANTERN), which nobody wrote for
// this test, remixed; and beside it what is known of it, for its score says when each bar begins, its key, its parts and who leads.
// So here one sees how often the beat, the one, the key and the singer are found. Into out/real.
import { mkdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { RATE } from "../remix/file.js";
import { cleaned, listen } from "../remix/listen.js";
import { render, wavOf } from "../remix/render.js";
import { TOLD, struckOf } from "../remix/stems.js";
import { write } from "../remix/write.js";
import { head, measure } from "./measure.js";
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
const key = readKey(made.key), pcs = (tonic, scale) => new Set(scale.map((s) => (tonic + s) % 12)), theirs = pcs(key.tonic, key.scale), mine = pcs(heard.key.tonic, heard.key.mode === "major" ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10]);
console.log(`${name}: ${made.kind ?? ""} ${score.bpm} BPM in ${meter}, ${score.bars} bars, ${(full / RATE).toFixed(0)} s, ${made.key}; ${score.players.join(" ")}`);
console.log(`BEAT ${name} found ${heard.bpm.toFixed(1)} (x${ratio.toFixed(2)}), off by ${(1000 * errors[errors.length >> 1]).toFixed(0)} ms, 90% within ${(1000 * errors[Math.floor(0.9 * errors.length)]).toFixed(0)} ms; ones right ${(100 * right).toFixed(0)}%; sure ${heard.sure.toFixed(2)}; loop ${heard.loop}; in ${heard.meter}, it is in ${meter}`);
console.log(`KEY ${name} ${made.key} heard as ${heard.key.tonic} ${heard.key.mode} (${heard.key.sure.toFixed(2)}), ${[...theirs].filter((x) => mine.has(x)).length} of ${theirs.size} notes shared; tuned ${heard.tuning.toFixed(2)}`);
if (alone) {
  for (const [comb, lift] of [[0, 0], [0.6, 0], [0.8, 0], [1, 0], [0.8, 0.4], [1, 0.4], [1, 0.8], [0.8, 0]]) {
  Object.assign(TOLD, { comb, lift });
  const span = [Math.floor(heard.frames * 0.3), Math.floor(Math.min(heard.frames * 0.3 + 24 * RATE, heard.frames * 0.8))], all = timed("stems", () => whole(struckOf(clean, [span], heard))), { share } = all, lead = all.part("lead", ...span);
  let [xy, xx, yy, my, mm] = [0, 0, 0, 0, 0];
  for (let i = span[0]; i < span[1]; i++) { const x = lead[i - span[0]], y = 0.5 * (alone.l[i + off] + alone.r[i + off]), m = 0.5 * (clean.l[i] + clean.r[i]); xy += x * y; xx += x * x; yy += y * y; my += m * y; mm += m * m; }
  console.log(`LEAD ${name} comb ${comb} lift ${lift} "${score.players[sung]}": what is found is like him ${(xy / Math.sqrt(xx * yy || 1)).toFixed(2)}, the whole song was ${(my / Math.sqrt(mm * yy || 1)).toFixed(2)}; found is ${(10 * Math.log10(xx / mm)).toFixed(1)} dB to the song, he is ${(10 * Math.log10(yy / mm)).toFixed(1)}; struck ${share.toFixed(2)}`);
  }
}
// ---- What becomes of it ----
const db = (x) => (20 * Math.log10(Math.max(x, 1e-6))).toFixed(1), row = (what, l, r) => { const m = measure(l, r); console.log(`MIX ${`${name} ${what}`.padEnd(26)} ${m.bands.map((x) => x.toFixed(0).padStart(4)).join("")} | ${[m.level, m.punch, m.moved, m.range].map((x) => x.toFixed(1).padStart(6)).join("")}`); };
console.log(head); row("song", track.l, track.r);
console.log(`PARTS ${name} of the song: ${score.sections.map((s) => `${s.name}${s.bar}`).join(" ")}`);
for (let take = 1; take <= Number(takes); take++) {
  const s = write(heard, take), { l, r, meters } = timed(`take ${take}`, () => whole(render(s, heard, clean)));
  writeFileSync(`${at}/${take} take.wav`, new Uint8Array(wavOf(l, r)));
  console.log(`WAY ${name} take ${take}: ${s.tempo} BPM, sped ${s.speed.toFixed(2)}, up ${s.semis.toFixed(1)}, ${(l.length / RATE).toFixed(0)} s: ${s.scenes.map((x) => `${x.name}${x.bars}@${x.from}`).join(" ")}`);
  row(`take ${take}`, l, r);
  for (const m of meters) if (/hook|all|other|verse/.test(m.name)) console.log(`   ${m.name} track ${db(m.source)} drums ${db(m.drums)} bass ${db(m.bass)} low ${db(m.low)}; clear ${db(m.clear.source)} ${db(m.clear.drums)}`);
}
console.log("TIME", name, JSON.stringify(took));
