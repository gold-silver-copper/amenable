// What has to be true of a performance, whoever puts his hand on it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { remix } from "../../bakeoff.js";
import { glance, whole } from "../../ears/glance.js";
import { study } from "../../ears/study.js";
import { Concert } from "../../show/concert.js";
import { BLOCK, Stage } from "../../stage/stage.js";
import { alone, loop, only, song, waltz, weather } from "../tracks.js";

const s = song({ bars: 40 }), first = () => whole(glance(s)), all = (known) => Object.assign(known, whole(study(s, known))), until = (c, f) => { while (c.head < f && !c.over) c.block(); }, same = (a, b, to) => { for (let i = 0; i < to; i++) if (a.l[i] !== b.l[i] || a.r[i] !== b.r[i]) return i; return -1; };

test("the contract: the same for a seed, of a proper length, clean, and it leaves the song alone", async () => {
  const l = s.l.slice(), r = s.r.slice();
  for (const [track, parts] of [[s, null], [waltz(150, 60), null], [s, { voice: only(s.l.length / 48000, (t) => 0.2 * Math.sin(1382 * t) * (t % 3 < 2)), drums: only(s.l.length / 48000, () => 0) }]]) {
    const a = await remix(track, { parts, seed: 1 }), n = a.l.length / 48000; let top = 0; for (const x of [a.l, a.r]) for (const y of x) { if (!(Math.abs(y) <= 1)) assert.fail(`a sample is ${y}`); top = Math.max(top, Math.abs(y)); }
    assert.ok(n >= 60 && n <= 240, `${n} s`); assert.ok(top < 0.99 && top > 0.3, `its peak is ${top}`); assert.equal(a.l.length, a.r.length); assert.ok(a.notes.length > 50);
    if (track === s && !parts) { const b = await remix(track, { parts, seed: 1 }), c = await remix(track, { parts, seed: 2 }); assert.equal(same(a, b, a.l.length), -1); assert.ok(same(a, c, Math.min(a.l.length, c.l.length)) >= 0); }
  }
  assert.deepEqual([l, r], [s.l, s.r]);
});
test("what was played can be played again from its score, to the last sample", () => {
  const c = new Concert(s, all(first()), { seed: 3, seconds: 40, marks: true }); until(c, 9 * 48000); c.push("heavier", 6 * 48000); until(c, 20 * 48000);
  const tape = c.read(0, 20 * 48000), stage = new Stage({ song: { l: s.l, r: s.r, g: 1 } }, structuredClone(c.events)), L = new Float32Array(BLOCK), R = new Float32Array(BLOCK);
  for (let at = 0; at + BLOCK <= 20 * 48000; at += BLOCK) { stage.run(L, R); for (let i = 0; i < BLOCK; i++) if (Math.abs(L[i] - tape.l[at + i]) > 1e-4) assert.fail(`it is another one at ${(at + i) / 48000} s`); }
});
test("a hand on it changes what comes, soon, and nothing that was", () => {
  for (const what of ["drop", "tear", "breathe", "heavier", "stranger", "sing", "hook"]) {
    const c = new Concert(s, all(first()), { seed: 2, seconds: 60, marks: true }); until(c, 7 * 48000); c.heard(7 * 48000); until(c, 14 * 48000);
    const before = c.read(0, 14 * 48000), heard = 9 * 48000, at = c.push(what, heard);
    assert.ok(at >= heard && at < heard + 0.55 * 48000, `${what} is answered after ${(at - heard) / 48000} s`); until(c, 14 * 48000);
    const after = c.read(0, 14 * 48000); assert.equal(same(before, after, at), -1, `${what} changed what was`); const from = same(before, after, 14 * 48000); assert.ok(from >= 0 && from < at + 0.7 * 48000, `${what} is heard at ${from / 48000}`);
    if (what === "tear" || what === "breathe") { const off = c.push(what === "tear" ? "whole" : "breathed", 12 * 48000); assert.ok(off >= 12 * 48000 && off < 12.7 * 48000); }
    until(c, Infinity); assert.ok(c.over && c.frames < 100 * 48000, `${what}: it ends after ${c.frames / 48000}`); assert.ok(c.bars.every((b, i) => !i || b.f === c.bars[i - 1].f + c.bars[i - 1].n), "its bars follow each other");
  }
});
test("one can go back and on from there otherwise, and what was before stays", () => {
  const c = new Concert(s, all(first()), { seed: 4, seconds: 40, marks: true }); until(c, Infinity);
  const old = c.read(0, c.frames), i = Math.floor(c.bars.length / 2), f = c.bars[i].f, at = c.branch(i); assert.ok(at <= f && at > f - BLOCK); until(c, Infinity);
  const now = c.read(0, c.frames), from = same(old, now, Math.min(old.l.length, now.l.length)); assert.ok(from >= at, "what was before is another"); assert.ok(from < f + 6 * 48000, "it goes on as before");
  const later = c.push("drop", 5 * 48000); assert.ok(later >= 5 * 48000 && later < 6.5 * 48000, "one who has gone back is answered there");
});
test("it learns while it plays, and never stops for it", () => {
  const known = first(), c = new Concert(s, known, { seed: 5, seconds: 45, marks: true }); until(c, 6 * 48000); c.heard(6 * 48000); assert.ok(!c.events.some((e) => e.t === "bass"), "it plays a bass before it knows the key");
  c.learns(Object.assign(first(), whole(study(s, first())))); until(c, 14 * 48000);
  c.push("hook", 10 * 48000); until(c, Infinity); assert.ok(c.events.some((e) => e.t === "bass"));
});
test("no two seeds go the same way", () => { const known = all(first()), ways = [1, 2, 3, 4, 5, 6].map((seed) => { const c = new Concert(s, known, { seed, seconds: 60 }); while (c.frames === null) c.write(); return c.bars.map((b) => b.scene).join(" "); }); assert.equal(new Set(ways).size, 6); });
test("whatever is dropped becomes a remix: a scrap that goes round, somebody without a beat, weather, a jingle, and a song of nine minutes, which takes less time than it lasts", async () => {
  for (const [name, track] of [["loop", loop()], ["alone", alone()], ["weather", weather()], ["jingle", song({ bpm: 101, bars: 16 })], ["short bars", waltz(178, 30)], ["long", song({ bpm: 118, bars: 270 })]]) {
    const t = performance.now(), { l } = await remix(track, { parts: null, seed: 2 }), took = (performance.now() - t) / 1000, n = l.length / 48000; let e = 0; for (const x of l) { if (!(Math.abs(x) <= 1)) assert.fail(`${name}: a sample is ${x}`); e += x * x; }
    assert.ok(n >= 60 && n <= 240, `${name}: ${n} s`); assert.ok(Math.sqrt(e / l.length) > 0.05, `${name} is nearly silent`); if (name === "long") assert.ok(took < track.l.length / 48000, `it took ${took} s`);
  }
});
test("one side of nothing, or two that are opposites, are songs too", async () => { const { l, r } = song({ bars: 12 }), none = new Float32Array(l.length); for (const track of [{ l, r: none }, { l, r: l.map((x) => -x) }]) { const y = await remix(track, { seed: 1 }); assert.ok(y.l.some((x) => Math.abs(x) > 0.2)); } });
test("the song is played in the key it says, whether its speed goes along or not, and the bass stands on its notes", () => {
  const known = all(first()), sum = (rows) => { const v = new Float32Array(12); for (const c of rows) { const m = c.reduce((a, b) => a + b, 0) || 1; for (let i = 0; i < 12; i++) v[i] += c[i] / m; } return v; }, own = sum(known.chroma); let moved = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const c = new Concert(s, known, { seed, seconds: 45 }); while (c.frames === null) c.write();
    const { semis } = c.mind.s, by = Math.round(semis); if (Math.abs(semis - by) > 0.2) continue;
    const stage = new Stage({ song: { l: s.l, r: s.r, g: 1 } }, c.events.filter((e) => e.t === "song" || (e.t === "desk" && !/worn|echo|room/.test(e.knob)))), out = { l: new Float32Array(c.frames), r: new Float32Array(c.frames) }, L = new Float32Array(BLOCK), R = new Float32Array(BLOCK);
    for (let at = 0; at + BLOCK <= c.frames; at += BLOCK) { stage.run(L, R); out.l.set(L, at); out.r.set(R, at); }
    const heard = sum(whole(study(out, whole(glance(out)))).chroma), like = (turn) => { let [xy, xx, yy] = [0, 0, 0]; const m = own.reduce((a, b) => a + b) / 12, n = heard.reduce((a, b) => a + b) / 12; for (let i = 0; i < 12; i++) { const x = own[(((i - turn) % 12) + 12) % 12] - m, y = heard[i] - n; xy += x * y; xx += x * x; yy += y * y; } return xy / Math.sqrt(xx * yy); }, best = Array.from({ length: 12 }, (_, k) => k).reduce((a, b) => (like(b) > like(a) ? b : a));
    console.log(`seed ${seed}: ${semis.toFixed(2)} semitones at ${c.mind.s.tempo.toFixed(1)}, heard ${best > 6 ? best - 12 : best}, alike ${like(best).toFixed(2)}`); assert.equal(best, ((by % 12) + 12) % 12, `seed ${seed}`); if (by) moved++;
    const notes = c.events.filter((e) => e.t === "bass").map((e) => e.midi - semis - known.tuning), scale = new Set([0, 2, 4, 5, 7, 9, 11]), right = notes.filter((m) => scale.has(((Math.round(m) % 12) + 12) % 12)).length / Math.max(1, notes.length); assert.ok(right > 0.6, `the bass is in the key for ${right} of its notes`);
  }
  assert.ok(moved >= 2, `only ${moved} of them were moved at all`);
});
