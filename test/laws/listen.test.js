import assert from "node:assert/strict";
import test from "node:test";
import { listen } from "../../listen/index.js";
import { mapped } from "../../listen/map.js";
import { RATE } from "../../net/file.js";
import { alone, loop, song, waltz, weather, whole } from "../tracks.js";

const middle = (x) => [...x].sort((a, b) => a - b)[x.length >> 1];
/** How far, in ms, half the beats of a song lie at most from one that was found, or from the middle between two. */
const off = (truth, beats) => middle(truth.map((t) => { let best = Infinity; for (let i = 1; i < beats.length; i++) for (const b of [beats[i], (beats[i] + beats[i - 1]) / 2]) best = Math.min(best, Math.abs(b / RATE - t)); return 1000 * best; }));

for (const [name, made] of Object.entries({ steady: { bpm: 124 }, slow: { bpm: 84 }, fast: { bpm: 171 }, "very fast": { bpm: 190 }, middling: { bpm: 143 }, drifting: { bpm: 118, to: 131 }, "without drums": { bpm: 110, drums: false } })) test(`the beat of a ${name} song is found`, () => {
  const s = song(made), heard = whole(listen(s)), folded = heard.bpm / s.bpm, near = [0.5, 1, 2].some((k) => Math.abs(folded / k - 1) < 0.04), late = off(s.beats.slice(4, -4), heard.beats);
  console.log(`  ${name}: ${s.bpm} BPM, heard ${heard.bpm.toFixed(2)} in ${heard.meter}, ${late.toFixed(1)} ms off, ${heard.keys.name}, ${heard.atoms.length} atoms, sung ${heard.sung}`);
  assert.ok(near, `${heard.bpm} for ${s.bpm}`);
  assert.ok(late < 14, `${late} ms`);
  assert.equal(heard.meter, 4);
  assert.ok(["A minor", "C major"].includes(heard.keys.name), heard.keys.name);
});

test("a waltz is heard in three", () => { const heard = whole(listen(waltz())); console.log(`  waltz: ${heard.bpm.toFixed(1)} in ${heard.meter}`); assert.equal(heard.meter, 3); });

test("atoms are where strokes are, in order, and each is something", () => {
  const s = song(), heard = whole(listen(s)), { atoms } = heard, kinds = {};
  atoms.forEach((a, i) => { assert.equal(a.id, i); assert.ok(a.at >= 0 && a.at + a.n <= s.l.length + 480 && a.n > 0); assert.ok(!i || a.at >= atoms[i - 1].at); assert.ok(Number.isFinite(a.bright + a.flat + a.loud + a.beat + a.struck)); kinds[a.kind] = (kinds[a.kind] ?? 0) + 1; });
  console.log("  ", JSON.stringify(kinds));
  assert.ok(atoms.length > 300, `${atoms.length} atoms`);
  // The bars with drums have eight strokes each; where they begin is known.
  const eighths = s.beats.slice(20, 60).flatMap((b, i, all) => [b, (b + (all[i + 1] ?? b + 0.48)) / 2]), found = eighths.filter((t) => atoms.some((a) => Math.abs(a.at / RATE - t) < 0.012)).length / eighths.length;
  assert.ok(found > 0.85, `${found} of the strokes are atoms`);
});

test("every kind of sound can be listened to", () => { for (const [name, s] of Object.entries({ alone: alone(), weather: weather(), loop: loop() })) { const h = whole(listen(s)); console.log(`  ${name}: ${h.bpm.toFixed(1)} in ${h.meter}, ${h.atoms.length} atoms, ${h.blocks.length} blocks`); assert.ok(h.beats.length > 4 && h.beats.every(Number.isFinite)); } });

test("the map is the same each time, and lays together what is alike", () => {
  const heard = whole(listen(song())), { x, y } = whole(mapped(heard.atoms)), again = whole(mapped(heard.atoms));
  assert.deepEqual(x, again.x);
  const far = (i, j) => Math.hypot(x[i] - x[j], y[i] - y[j]), hats = heard.atoms.filter((a) => a.kind === "hat").map((a) => a.id), others = heard.atoms.filter((a) => a.part !== "drums").map((a) => a.id);
  let [near, wide] = [0, 0];
  for (let k = 0; k < 200; k++) { near += far(hats[k % hats.length], hats[(k * 7 + 3) % hats.length]); wide += far(hats[k % hats.length], others[(k * 11) % others.length]); }
  console.log(`  hats lie ${(near / 200).toFixed(3)} apart, ${(wide / 200).toFixed(3)} from what is no drum`);
  assert.ok(x.every((v) => v >= 0 && v <= 1) && y.every((v) => v >= 0 && v <= 1));
  assert.ok(hats.length > 20 && near < 0.8 * wide);
});
