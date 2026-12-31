import assert from "node:assert/strict";
import test from "node:test";
import { name, remix } from "../../bakeoff.js";
import { measured } from "../measure.js";
import { alone, loop, only, song, waltz, weather } from "../tracks.js";

/** What must hold of any remix of any song. */
async function lawful(what, s, options = {}) {
  const before = [s.l.slice(), s.r.slice()], t = performance.now(), { l, r, notes } = await remix(s, { parts: null, seed: 1, ...options }), took = (performance.now() - t) / 1000, long = l.length / 48000;
  assert.deepEqual(s.l, before[0]); assert.deepEqual(s.r, before[1]);
  assert.ok(l instanceof Float32Array && l.length === r.length && typeof notes === "string" && notes.length > 20);
  assert.ok(long >= 60 && long <= 240, `${what}: ${long} s`);
  let peak = 0; for (let i = 0; i < l.length; i++) { if (!Number.isFinite(l[i]) || !Number.isFinite(r[i])) assert.fail(`${what}: no number at ${i}`); peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i])); }
  assert.ok(peak < 1 && (options.silent || peak > 0.3), `${what}: peak ${peak}`);
  const bpm = Number(/made (\d+) BPM/.exec(notes)?.[1]), m = measured({ l, r }, bpm);
  console.log(`  ${what}: ${long.toFixed(0)} s of ${(s.l.length / 48000).toFixed(0)} in ${took.toFixed(1)} s, ${bpm} BPM, level ${m.level.toFixed(1)}, contrast ${m.contrast.toFixed(1)}, beat ${m.beat.toFixed(2)} at ${m.off.toFixed(0)} ms, tears ${m.clicks} (${m.strokes} on strokes), holes ${m.holes} (${m.longest.toFixed(2)} s)`);
  return { l, r, notes };
}

test("it has a name", () => assert.equal(typeof name, "string"));
test("a song, twice the same, and with another seed another", async () => {
  const s = song({ bars: 48 }), a = await lawful("song", s), b = await remix(s, { parts: null, seed: 1 }), c = await lawful("song, seed 2", s, { seed: 2 });
  assert.deepEqual(a.l, b.l); assert.deepEqual(a.r, b.r); assert.notEqual(a.l.length, c.l.length);
});
test("its parts are used if they are given", async () => {
  const full = song({ bars: 40 }), bare = song({ bars: 40, drums: false }), drums = { l: full.l.map((x, i) => x - bare.l[i]), r: full.r.map((x, i) => x - bare.r[i]) }, voice = { l: new Float32Array(full.l.length), r: new Float32Array(full.l.length) };
  await lawful("told apart, nobody sings", full, { parts: { voice, drums }, seed: 3 });
});
test("a waltz", () => lawful("waltz", waltz(), { seed: 2 }));
test("a loop of some seconds", () => lawful("loop", loop(), { seed: 4 }));
test("a singer by himself", () => lawful("alone", alone(), { seed: 5 }));
test("weather", () => lawful("weather", weather(), { seed: 6 }));
test("silence", () => lawful("silence", only(20, () => 0), { silent: true }));
test("a damaged file, very loud", () => { const s = song({ bars: 16 }); for (let i = 0; i < s.l.length; i++) { s.l[i] *= 8; s.r[i] *= 8; } s.l[50000] = NaN; s.r[70000] = Infinity; return lawful("damaged", s); });
test("a single click, and nearly nothing at all", async () => { await lawful("click", only(3, (t, i) => (i === 1000 ? 0.9 : 0)), { silent: true }); await lawful("a moment", only(0.9, (t) => 0.3 * Math.sin(2000 * t))); });
test("nine minutes, of which eight are used", async () => { const s = song({ bars: 48 }), n = 48000 * 545, l = new Float32Array(n), r = new Float32Array(n); for (let a = 0; a < n; a += s.l.length) { l.set(s.l.subarray(0, Math.min(s.l.length, n - a)), a); r.set(s.r.subarray(0, Math.min(s.l.length, n - a)), a); } await lawful("nine minutes", { l, r }, { seed: 2 }); });
