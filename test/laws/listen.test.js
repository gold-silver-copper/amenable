// Whether it hears what is there.
import test from "node:test";
import assert from "node:assert/strict";
import { RATE, Unfit } from "../../remix/file.js";
import { cleaned, listen } from "../../remix/listen.js";
import { loudness } from "../../remix/render.js";
import { alone, loop, only, song, tone, waltz, weather, whole } from "../tracks.js";

const hear = (track) => whole(listen(whole(cleaned({ l: track.l.slice(), r: track.r.slice() }))));
/** Twice and half as fast are the same beat to a remix. */
const octave = (bpm, to) => Math.min(...[0.5, 1, 2].map((k) => Math.abs((bpm * k) / to - 1)));
/** Seconds each true beat lies from the nearest of a grid; or from half a beat of it, if it was heard half as fast. */
const off = (heard, beats, late) => beats.slice(8, -8).map((b) => { let least = 9; for (let k = 0; k < heard.beats.length - 1; k++) for (const x of heard.bpm > (45 * (beats.length - 1)) / (beats.at(-1) - beats[0]) ? [heard.beats[k]] : [heard.beats[k], (heard.beats[k] + heard.beats[k + 1]) / 2]) least = Math.min(least, Math.abs(x / RATE + late - b)); return least; }).sort((a, b) => a - b);

for (const [bpm, bars] of [[84, 24], [100, 24], [124, 24], [139, 24], [172, 24], [124, 16], [124, 13], [90, 11]]) test(`the beat of ${bars} bars at ${bpm}, to their end`, () => {
  const track = song({ bpm, bars }), heard = hear(track);
  assert.ok(octave(heard.bpm, bpm) < 0.01, `${heard.bpm}`);
  // (It is cut to where it begins to sound.)
  const late = track.l.findIndex((x) => Math.abs(x) > 1e-3) / RATE - 0.005, far = off(heard, track.beats, late);
  assert.ok(far[Math.floor(0.9 * far.length)] < 0.03, `${far[Math.floor(0.9 * far.length)]}`);
});
test("a waltz is heard in three, and each of its bars is one of ours; and what is in four stays so", () => {
  const heard = hear(waltz(132)), bar = (3 * 60 * RATE) / 132;
  assert.equal(heard.meter, 3);
  for (let b = 0; b < heard.bars; b++) { const at = heard.at(4 * b) / bar; assert.ok(Math.abs(at - Math.round(at)) < 0.03, `bar ${b} at ${at}`); }
  for (const track of [song(), song({ bpm: 98, to: 112 }), song({ drums: false }), alone(), weather()]) assert.equal(hear(track).meter, 4);
});
test("a beat that drifts is followed", () => {
  const track = song({ bpm: 98, to: 112 }), heard = hear(track), late = track.l.findIndex((x) => Math.abs(x) > 1e-3) / RATE - 0.005, far = off(heard, track.beats, late);
  assert.ok(far[Math.floor(0.9 * far.length)] < 0.045, `${far[Math.floor(0.9 * far.length)]}`);
});
test("a loop is so many beats and no more, from its first", () => {
  const heard = hear(loop(100));
  assert.ok([8, 16, 4].includes(heard.count), `${heard.count}`); assert.equal(heard.first, 0); assert.ok(Math.abs(heard.beats.at(-1) - heard.frames) < 1);
});
test("its key", () => { const { tonic, mode } = hear(song()).key; assert.ok((tonic === 9 && mode !== "major") || (tonic === 0 && mode === "major"), `${tonic} ${mode}`); });
test("how it is tuned", () => { const heard = hear(tone(6, 440 * 2 ** (0.3 / 12))); assert.ok(Math.abs(heard.tuning - 0.3) < 0.08, `${heard.tuning}`); });
test("what keeps no time has a grid all the same, and every place on it is on the track", () => {
  for (const track of [alone(), weather(), tone(3), loop(140)]) {
    const heard = hear(track);
    assert.ok(heard.bpm > 60 && heard.bpm < 180);
    for (let k = 1; k < heard.beats.length; k++) assert.ok(heard.beats[k] > heard.beats[k - 1]);
    for (let b = -20; b < 900; b += 0.37) { const at = heard.at(heard.within(b)), one = (60 * RATE) / heard.bpm; assert.ok(at > -one && at < heard.frames + one, `${b} is at ${at}`); assert.ok(Number.isFinite(heard.attack(heard.within(b)))); }
  }
});
test("soft, loud, crooked and broken tracks all come out as loud, and whole", () => {
  const { l, r } = song({ bars: 8 });
  for (const f of [(x) => x * 0.0008, (x) => Math.max(-1, Math.min(1, x * 40)), (x) => x + 0.4, (x, i) => (i % 5000 === 0 ? NaN : x), (x, i) => (i === 9 ? Infinity : x)]) {
    const out = whole(cleaned({ l: l.map(f), r: r.map(f) }));
    assert.ok(out.l.every(Number.isFinite)); assert.ok(Math.abs(loudness(out.l, out.r) / 0.14 - 1) < 0.6);
  }
});
test("two sides that are each other's opposite are heard", () => { const track = song({ bpm: 120, bars: 12 }); track.r = track.l.map((x) => -x); assert.ok(octave(hear(track).bpm, 120) < 0.02); });
test("silence and what is too short are turned away in words", () => {
  for (const track of [only(3, () => 0), only(3, () => 0.5), only(0.3, (t) => Math.sin(3000 * t)), only(4, (t) => (t < 0.2 ? Math.sin(3000 * t) : 0)), { l: new Float32Array(0), r: new Float32Array(0) }]) assert.throws(() => whole(cleaned(track)), Unfit);
});
