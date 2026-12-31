// The ear, on songs whose every beat and note is known.
import test from "node:test";
import assert from "node:assert/strict";
import { hear } from "../../ear/hear.js";
import { RATE } from "../../ear/file.js";
import { song, waltz } from "../tracks.js";

const errors = (found, beats) => [...found].filter((f) => f > beats[1] * RATE && f < beats.at(-2) * RATE).map((f) => Math.min(...beats.map((b) => Math.abs(b * RATE - f), Infinity)) / RATE).sort((a, b) => a - b);
test("the beat is found to the hundredth of a second, though it drifts", () => {
  for (const how of [{ bpm: 124 }, { bpm: 90 }, { bpm: 100, to: 112 }]) {
    const s = song(how), h = hear(s, null), halves = s.beats.flatMap((b, i) => (s.beats[i + 1] ? [b, (b + s.beats[i + 1]) / 2] : [b])), e = errors(h.beats, halves);
    assert.ok(e[Math.floor(0.9 * e.length)] < 0.02, `${JSON.stringify(how)}: ${e[e.length >> 1]} ${e[Math.floor(0.9 * e.length)]}, ${h.bpm}`);
  }
});
test("its key, its chords and its bars", () => {
  const h = hear(song({ bpm: 124 }), null), names = h.chords.map((c) => c.root);
  assert.ok(h.key.scale.map((s) => (s + h.key.tonic) % 12).sort((a, b) => a - b).join() === "0,2,4,5,7,9,11", h.key.name);
  assert.equal(h.meter, 4);
  const sure = h.chords.filter((c) => c.sure > 0.33); assert.ok(sure.length > names.length / 3, `${sure.length} of ${names.length}`);
  assert.ok(sure.filter((c) => [9, 5, 0, 7].includes(c.root)).length > 0.85 * sure.length);
});
test("a waltz is one", () => { const h = hear(waltz(), null); assert.equal(h.meter, 3, h.against.join(" ")); });
