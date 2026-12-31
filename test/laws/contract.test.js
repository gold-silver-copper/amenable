// What a remix is, whatever song is dropped: long enough, whole, the same for a number and another for the next.
import test from "node:test";
import assert from "node:assert/strict";
import { remix } from "../../bakeoff.js";
import { measured } from "../ears.js";
import { alone, loop, song, tone, waltz, weather } from "../tracks.js";

const right = ({ l, r, notes }, what) => {
  const m = measured(l, r, 180);
  assert.equal(l.length, r.length); assert.equal(m.bad, 0, `${what}: a sample that is no number`); assert.ok(m.peak < 1, `${what}: ${m.peak}`);
  assert.ok(m.seconds >= 60 && m.seconds <= 240, `${what}: ${m.seconds} s\n${notes}`); assert.ok(m.hole < 3, `${what}: a hole of ${m.hole} s`);
  assert.ok(m.loud > -15 && m.loud < -6, `${what}: ${m.loud} LUFS`); assert.ok(m.loud - m.quiet > 4, `${what}: its quiet is only ${(m.loud - m.quiet).toFixed(1)} dB under its loud`); assert.ok(notes.length > 100);
  console.log(`   ${what}: ${m.seconds.toFixed(0)} s, ${m.loud.toFixed(1)} LUFS, quiet ${m.quiet.toFixed(1)}, peak ${m.peak.toFixed(2)}, clicks ${m.jumps}, hole ${m.hole.toFixed(2)}`);
};
const mark = (x) => { let h = 0; for (let i = 0; i < x.length; i++) h = (Math.imul(h, 31) + Math.round(x[i] * 1e6)) | 0; return h; };

test("a song gives a remix, the same for a number and another for the next, and stays as it was", async () => {
  const s = song({ bpm: 124 }), was = mark(s.l), a = await remix(s, { parts: null, seed: 1 }), b = await remix({ ...s, l: s.l.slice() }, { parts: null, seed: 1 }), c = await remix(s, { parts: null, seed: 2 });
  right(a, "seed 1"); right(c, "seed 2");
  assert.equal(mark(a.l), mark(b.l)); assert.equal(mark(s.l), was); assert.notEqual(a.notes, c.notes); assert.notEqual(a.notes.split("\n")[0], c.notes.split("\n")[0]);
});
test("a song that drifts, a waltz, a jingle, weather, somebody alone, and one tone", async () => {
  for (const [what, s] of [["drifts", song({ bpm: 96, to: 108, bars: 20 })], ["waltz", waltz()], ["jingle", loop()], ["weather", weather()], ["alone", alone()], ["tone", tone(12)]]) right(await remix(s, { parts: null, seed: 3 }), what);
});
test("parts from a net are used, though one of them be silent", async () => {
  const s = song({ bpm: 90, bars: 16 }), nobody = { l: new Float32Array(s.l.length), r: new Float32Array(s.l.length) };
  right(await remix(s, { parts: { voice: nobody, drums: nobody }, seed: 4 }), "nobody");
});
test("what is no sound is refused in words", async () => { await assert.rejects(remix({ l: new Float32Array(48000), r: new Float32Array(48000) }, { parts: null, seed: 1 }), /no sound/i); });
test("eight minutes are heard and played in less time than they last", async () => {
  const s = song({ bpm: 132, bars: 280 }), begun = performance.now(), out = await remix(s, { parts: null, seed: 1 }), took = (performance.now() - begun) / 1000;
  right(out, `${(s.l.length / 48000).toFixed(0)} s of song in ${took.toFixed(0)} s`); assert.ok(took < 150, `${took} s`);
});
