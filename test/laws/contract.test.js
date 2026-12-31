// What the judge may count on.
import test from "node:test";
import assert from "node:assert/strict";
import { remix } from "../../bakeoff.js";
import { alone, loop, only, song, waltz, weather } from "../tracks.js";

const RATE = 48000, sum = (x) => { let h = 0; for (let i = 0; i < x.length; i += 3) h = (Math.imul(h, 31) + Math.round(x[i] * 1e6)) | 0; return h; };
const copy = (x) => ({ l: x.l.slice(), r: x.r.slice() });
function holds({ l, r, notes }, what) { assert.ok(l instanceof Float32Array && r instanceof Float32Array && l.length === r.length, what); const s = l.length / RATE; assert.ok(s >= 60 && s <= 240, `${what}: ${s} s`); let top = 0, e = 0; for (let i = 0; i < l.length; i++) { if (!Number.isFinite(l[i]) || !Number.isFinite(r[i])) assert.fail(`${what}: no number at ${i}`); top = Math.max(top, Math.abs(l[i]), Math.abs(r[i])); e += l[i] ** 2; } assert.ok(top < 1 && top > 0.1, `${what}: peak ${top}`); assert.ok(typeof notes === "string" && notes.length > 40); return s; }

test("the same seed is the same remix, another seed is another, and the song is left alone", async (t) => {
  const x = song({ bpm: 100 }), { l, r } = x, before = [sum(l), sum(r)], begun = performance.now(), a = await remix({ l, r }, { parts: null, seed: 1 }), took = (performance.now() - begun) / 1000;
  t.diagnostic(`${took.toFixed(1)} s for a song of ${(l.length / RATE).toFixed(0)} s, a remix of ${holds(a, "one").toFixed(0)} s\n${a.notes}`);
  const b = await remix({ l, r }, { parts: null, seed: 2 }), c = await remix(copy({ l, r }), { parts: null, seed: 1 }); holds(b, "two");
  assert.deepEqual([sum(l), sum(r)], before); assert.equal(sum(a.l), sum(c.l)); assert.equal(sum(a.r), sum(c.r)); assert.notEqual(sum(a.l), sum(b.l));
  assert.ok(took < l.length / RATE, `${took} s`);
});
test("with a singer and drums told apart", async () => { const x = song(), v = alone(x.l.length / RATE), parts = { voice: { l: v.l.slice(0, x.l.length), r: v.r.slice(0, x.l.length) }, drums: only(x.l.length / RATE, () => 0) }, l = x.l.map((s, i) => s + (v.l[i] ?? 0)), r = x.r.map((s, i) => s + (v.r[i] ?? 0)); parts.voice = { l: Float32Array.from(l, (_, i) => v.l[i] ?? 0), r: Float32Array.from(l, (_, i) => v.r[i] ?? 0) }; parts.drums = { l: parts.drums.l.length === l.length ? parts.drums.l : new Float32Array(l.length), r: parts.drums.r.length === l.length ? parts.drums.r : new Float32Array(l.length) }; const y = await remix({ l, r }, { parts, seed: 1 }); holds(y, "sung"); assert.match(y.notes, /somebody sings/); });
for (const [what, make] of Object.entries({ "a waltz": () => waltz(), "one that drifts": () => song({ bpm: 104, to: 118 }), "a jingle": () => song({ bpm: 128, bars: 16 }), "a loop": () => loop(), "weather": () => weather(), "somebody alone": () => alone(40), "silence": () => only(30, () => 0) })) test(what, async (t) => { const { l, r } = make(), begun = performance.now(), y = await remix({ l, r }, { parts: null, seed: 1 }), took = (performance.now() - begun) / 1000; if (what !== "silence") t.diagnostic(`${took.toFixed(1)} s for ${(l.length / RATE).toFixed(0)}; ${holds(y, what).toFixed(0)} s of remix\n${y.notes.split("\n").slice(0, 3).join("\n")}`); else { assert.ok(y.l.every(Number.isFinite)); assert.ok(y.l.length >= 60 * RATE); } });
test("eight minutes and more", async (t) => { const x = song({ bpm: 126, bars: 32 }), n = 530 * RATE, l = new Float32Array(n), r = new Float32Array(n), round = Math.round((128 * 60 * RATE) / 126); for (let i = 0; i < n; i++) { l[i] = x.l[14400 + (i % round)]; r[i] = x.r[14400 + (i % round)]; } const begun = performance.now(), y = await remix({ l, r }, { parts: null, seed: 1 }); t.diagnostic(`${((performance.now() - begun) / 1000).toFixed(1)} s; ${holds(y, "long").toFixed(0)} s`); });
