// What has to be true of the tape machine and of the stage.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Cut } from "../../stage/cut.js";
import { pressed } from "../../stage/drums.js";
import { memento } from "../../stage/memento.js";
import { Stage } from "../../stage/stage.js";
import { tone } from "../tracks.js";

const played = (cut, n) => { const l = new Float32Array(n), no = new Float32Array(128), L = new Float32Array(128), R = new Float32Array(128); for (let at = 0; at < n; at += 128) { L.fill(0); R.fill(0); cut.run(L, R, no, no, no, no, 128); l.set(L.subarray(0, Math.min(128, n - at)), at); } return l; };
/** How often it swings in a second. */
const pitch = (x, from, to) => { let n = 0; for (let i = from + 1; i < to; i++) if (x[i - 1] <= 0 && x[i] > 0) n++; return (n * 48000) / (to - from); };
const t = tone(6, 440), tapes = [{ l: t.l, r: t.r, g: 1 }];

test("a tape that is read faster is higher, backwards it is not, and drawn out it stays", () => {
  assert.ok(Math.abs(pitch(played(new Cut(tapes, { rate: 1.5, n: 48000 }), 48000), 2000, 46000) - 660) < 3);
  assert.ok(Math.abs(pitch(played(new Cut(tapes, { from: 200000, rate: -1, n: 48000 }), 48000), 2000, 46000) - 440) < 3);
  for (const by of [0.5, 0.8, 1.3, 2]) assert.ok(Math.abs(pitch(played(new Cut(tapes, { way: [1000, 1000 + 96000 * by], n: 96000 }), 96000), 4000, 90000) - 440) < 5, `drawn out by ${by}`);
});
test("a cut begins and ends without a step, and is silent then", () => { const x = played(new Cut(tapes, { from: 30, rate: 1, n: 20000, into: 48, out: 96 }), 24000); let top = 0; for (let i = 1; i < x.length; i++) top = Math.max(top, Math.abs(x[i] - x[i - 1])); assert.ok(top < 0.03, `${top}`); assert.ok(x.subarray(20001).every((y) => y === 0)); });
test("a stage that is put back plays the same again", () => {
  const spec = { kit: "tight", bpm: 160, steps: 32, hits: [[0, "kick", 1], [4, "snare", 1], [8, "kick", 1], [12, "snare", 1]], worn: 0.4, seed: 1 }, events = [{ f: 0, t: "desk", knob: "worn", to: 0.8, n: 20000 }, { f: 0, t: "song", n: 60000, mix: [1, 0, 0], gain: 1, way: [0, 70000], rate: 1.1 }, { f: 0, t: "break", of: spec, at: 0, rate: 1.1, n: 40000, gain: 1 }, { f: 100, t: "bass", n: 30000, midi: 33, kind: "reese", vel: 1 }, { f: 9000, t: "hit", kit: "tight", hit: "snare", vel: 1, echo: 0.5, room: 0.5 }, { f: 20000, t: "bass", n: 30000, midi: 36, kind: "rust", vel: 1, slide: true }];
  const stage = new Stage({ song: { ...t, g: 1 } }, events), L = new Float32Array(128), R = new Float32Array(128), run = (n) => { const out = []; for (let i = 0; i < n; i++) { stage.run(L, R); out.push(...L); } return out; };
  run(100); const back = memento(stage), one = run(200); back(); const two = run(200); assert.deepEqual(one, two); back(); assert.deepEqual(run(200), one);
});
test("a break goes round without a seam", () => { const b = pressed({ kit: "tight", bpm: 160, steps: 32, hits: [[0, "kick", 1], [30, "snare", 1]], worn: 0.4, seed: 1 }); assert.ok(Math.abs(b.l[b.l.length - 5] - b.l[0]) < 0.2); assert.equal(b.l.length, Math.round(b.step * 32) + 4); });
