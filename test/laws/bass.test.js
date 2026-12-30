// What has to be true of whoever growls, and of the 808.
import test from "node:test";
import assert from "node:assert/strict";
import { sub808, wobble } from "../../players/bass.js";
import { MOUTHS } from "../../remix/borrowed.js";
import { RATE } from "../../remix/file.js";

/** Notes at their seconds, played in blocks that fit nothing; and a second for them to end. */
function played(player, notes) {
  const inst = player.make({ rate: RATE, bpm: 175 }), end = Math.round((Math.max(...notes.map((e) => e.at + e.long)) + 1) * RATE), L = new Float32Array(end), R = new Float32Array(end), todo = notes.map(({ at, long, ...e }) => ({ vel: 0.9, heat: 0.85, ...e, f: Math.round(at * RATE), n: Math.round(long * RATE) }));
  for (let f = 0; f < end;) { while (todo[0]?.f <= f) inst.note(todo.shift()); const to = Math.min(end, f + 333, todo[0]?.f ?? end); inst.run(L, R, f, to); f = to; }
  return [L, R];
}
const rms = (x, a, b) => { let e = 0; for (let i = Math.round(a * RATE); i < Math.round(b * RATE); i++) e += x[i] ** 2; return Math.sqrt(e / Math.round((b - a) * RATE)); };
const sound = (x) => { let top = 0; for (const y of x) { if (!Number.isFinite(y)) return NaN; top = Math.max(top, Math.abs(y)); } return top; };

for (const kind of new Set(MOUTHS.flat())) test(`${kind} speaks, and is silent when it has spoken`, () => {
  const [L, R] = played(wobble(kind), [{ at: 0, long: 0.6, midi: 33, wob: 3 }, { at: 0.6, long: 0.1, midi: 45, tone: "bite" }, { at: 0.8, long: 0.5, midi: 33, tone: "rise", wob: 1, bend: 7 }]);
  for (const x of [L, R]) { assert.ok(sound(x) > 0.05 && sound(x) < 4, `${sound(x)}`); assert.ok(rms(x, 0.1, 0.5) > 0.02); assert.ok(rms(x, 2.1, 2.3) < 1e-3); }
});
test("a mouth that has let go of its note is shut", () => {
  const inst = wobble("yoi").make({ rate: RATE, bpm: 175 }), L = new Float32Array(480), R = new Float32Array(480);
  inst.note({ f: 0, n: 2400, midi: 33, vel: 0.9, heat: 1, wob: 4, tone: "fall" });
  let open = 0;
  for (let b = 0; b < 40; b++) { inst.run(L, R, 0, 480); if (b < 5) open = Math.max(open, inst.seen.mouth); if (b > 5) assert.equal(inst.seen.mouth, 0, `block ${b}`); }
  assert.ok(open > 0.2, `${open}`);
});
test("an 808 slides without being struck again, falls where it is told, and ends", () => {
  const [L] = played(sub808(), [{ at: 0, long: 0.5, midi: 33, slide: true }, { at: 0.5, long: 0.5, midi: 40 }, { at: 1, long: 0.6, midi: 33, bend: -12 }]);
  assert.ok(sound(L) > 0.2 && sound(L) < 2.5); const [before, after] = [rms(L, 0.4, 0.48), rms(L, 0.52, 0.6)];
  assert.ok(after > 0.5 * before && after < 1.02 * before, `${before} and ${after}`); assert.ok(rms(L, 2.3, 2.5) < 1e-3);
});
