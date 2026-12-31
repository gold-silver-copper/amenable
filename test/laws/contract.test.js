// What the judge asks for: bakeoff.js, on songs of every kind.
import { test } from "node:test";
import assert from "node:assert/strict";
import { name, remix } from "../../bakeoff.js";
import { guessed } from "../../hear/split.js";
import { alone, loop, song, tone, waltz, weather } from "../tracks.js";

const sum = (x) => { let h = 0; for (let i = 0; i < x.length; i += 7) h = (Math.imul(h, 31) + Math.round(x[i] * 1e6)) | 0; return h; };
const holds = (made, what) => {
  let peak = 0; for (const x of [made.l, made.r]) for (let i = 0; i < x.length; i++) { if (!Number.isFinite(x[i])) assert.fail(`${what}: no number at ${i}`); peak = Math.max(peak, Math.abs(x[i])); }
  assert.ok(peak < 0.98 && peak > 0.2, `${what}: peak ${peak}`); assert.equal(made.l.length, made.r.length); assert.ok(made.notes.length > 50);
};
test("a song becomes a remix in less time than it lasts, the same for the same seed, and is left as it was", async () => {
  assert.equal(name, "ghost");
  const s = song({ bpm: 128, bars: 64 }), before = [sum(s.l), sum(s.r)], t = performance.now(), a = await remix(s, { parts: null, seed: 1 }), took = (performance.now() - t) / 1000, seconds = s.l.length / 48000;
  holds(a, "song"); assert.ok(a.l.length / 48000 >= 60 && a.l.length / 48000 <= 240, `${a.l.length / 48000} s`); console.log(`${seconds.toFixed(0)} s of song, ${(a.l.length / 48000).toFixed(0)} s of remix in ${took.toFixed(1)} s\n${a.notes}`);
  assert.ok(took < seconds, `${took.toFixed(0)} s for ${seconds.toFixed(0)} s of song`);
  const b = await remix(s, { parts: null, seed: 1 }); assert.deepEqual([sum(b.l), sum(b.r), b.notes], [sum(a.l), sum(a.r), a.notes]); assert.deepEqual([sum(s.l), sum(s.r)], before);
  const c = await remix(s, { parts: null, seed: 2 }); holds(c, "seed 2"); assert.notEqual(sum(c.l), sum(a.l)); assert.notEqual(c.notes, a.notes);
});
test("with the parts told apart, and of whatever it is given", async () => {
  const s = song({ bpm: 110, to: 118, bars: 20 }), parts = guessed(s); holds(await remix(s, { parts, seed: 3 }), "parts");
  for (const [what, x] of Object.entries({ waltz: waltz(150, 40), jingle: loop(100), alone: alone(20), weather: weather(30), silence: tone(6, 440, 0) })) { const made = await remix(x, { parts: null, seed: 2 }); if (what !== "silence") holds(made, what); else assert.ok(made.l.every(Number.isFinite)); }
});
