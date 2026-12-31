// The machine the song is on: what is cut lies on the song's own beat, however that drifts, and is as high as it is asked for.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Renderer } from "../../engine/render.js";
import { played, staged } from "../../ghost/song.js";

const RATE = 48000, GRAIN = 1 / 16384;
/** A song whose beats come faster and faster, with a click on each eighth, over a tone. */
function song({ click = 1, tone = 0.2, hz = 220, beats: many = 120 } = {}) {
  const beats = [6000]; for (let i = 0; i < many; i++) beats.push(beats.at(-1) + (60 * RATE) / (118 + 0.08 * i));
  const n = Math.ceil(beats.at(-1) + RATE), x = new Float64Array(n);
  if (tone) for (let i = 0; i < n; i++) x[i] += tone * Math.sin((2 * Math.PI * hz * i) / RATE);
  if (click) for (let h = 0; h < 2 * many; h++) { const k = h >> 1, at = Math.round(beats[k] + ((beats[k + 1] - beats[k]) * (h % 2)) / 2); for (let i = 0; i < 1500; i++) x[at + i] += click * Math.exp(-i / 90) * Math.sin(i * 0.9 + 1); }
  const a = Int16Array.from(x, (y) => Math.round(y / GRAIN)), none = new Int16Array(n);
  return { a: [a, a], v: [a, a], d: [a, a], none, grain: GRAIN, beats: Float64Array.from(beats), first: 0, tuning: 0, gains: { all: 1, voice: 1, drums: 1, bed: 1, band: 1, groove: 1 }, hits: new Array(2 * beats.length).fill(1) };
}
const sound = (rows, reel, seconds = 8, start = 0) => { const text = `const bpm = 170\n${rows}`, { score } = played({ title: "x", commits: [{ bar: 0, bars: 8, why: "x", text }] }), l = new Float32Array(seconds * RATE), r = new Float32Array(seconds * RATE); new Renderer(...staged(score, reel), start).fill(l, r); return { l, r, perBeat: score.perBeat }; };
/** Where something begins: the frame at which it is suddenly loud. */
const strokes = (x) => { const out = []; for (let i = 200, last = -9999; i < x.length; i++) { const d = Math.abs(x[i] - x[i - 1]); if (d > 0.12 && i - last > 2400) { out.push(i); last = i; } } return out; };

test("a song that drifts lies on our beat, eighth for eighth, faster and slower than it was", () => {
  for (const part of ["all", "drums"]) for (const [each, up] of [[1, 0], [1, 3], [2, 0]]) {
    const reel = song({ tone: 0 }), { l, perBeat } = sound(`const each = ${each}\nconst a = tape("${part}", { level: 6, room: -60, up: ${up} }).play(run(bar(4), 64))`, reel), found = strokes(l), step = (perBeat * each) / 2;
    assert.ok(found.length > 0.9 * Math.floor(l.length / step), `${part} ${each} ${up}: ${found.length} strokes of ${Math.floor(l.length / step)}`);
    const off = found.map((f) => { const k = Math.round(f / step); return Math.abs(f - k * step) / 48; }).sort((x, y) => x - y);
    assert.ok(off[Math.floor(0.9 * (off.length - 1))] < 6, `${part} ${each} ${up}: 90% within ${off[Math.floor(0.9 * (off.length - 1))].toFixed(1)} ms`);
  }
});
test("what goes faster is as high as it was, unless it is asked to be higher", () => {
  const crossings = (x) => { let n = 0; for (let i = RATE; i < 5 * RATE; i++) if (x[i - 1] < 0 && x[i] >= 0) n++; return n / 4; };
  for (const [up, hz] of [[0, 220], [12, 440], [-5, 220 * 2 ** (-5 / 12)]]) { const { l } = sound(`const a = tape("voice", { room: -60, echo: -60, up: ${up} }).play(run(8, 64))`, song({ click: 0 })), is = crossings(l); assert.ok(Math.abs(is - hz) < 0.02 * hz, `${up}: ${is} Hz, not ${hz.toFixed(0)}`); }
});
test("a tone that is drawn out or squeezed has no click in it", () => {
  for (const how of ["run(8, 64)", "slice(8, { slow: 2, long: 64 })", "slice(24, { back: true, long: 64 })"]) { const { l } = sound(`const a = tape("bed", { room: -60 }).play(${how})`, { ...song({ click: 0, tone: 0.3 }), v: undefined, d: undefined }, 6); let top = 0, most = 0; for (let i = RATE; i < l.length; i++) { top = Math.max(top, Math.abs(l[i])); most = Math.max(most, Math.abs(l[i] - 2 * l[i - 1] + l[i - 2])); } assert.ok(top > 0.01 && most < 0.05 * top, `${how}: ${most} in ${top}`); }
});
test("a place that is gone to sounds as it would have, and nothing is ever no number", () => {
  const reel = song(), rows = 'const hook = bar(3)\nconst a = tape("all").play(run(hook, 20), from(hook, [0, slice(1, { times: 4 }), slice(2, { back: true }), brake(3), zoom(4, { long: 4, up: 12 })]), slice(hook, { crush: 9, long: 4 }), spin(hook))\nconst b = tape("voice", { worn: 0.8 }).play(stagger(hook), slice(9000, { long: 8 }), slice(-300, { long: 8 }))', whole = sound(rows, reel, 8), late = sound(rows, reel, 3, 4 * RATE);
  for (const x of [whole.l, whole.r, late.l]) assert.ok(x.every(Number.isFinite));
  let [xy, xx, yy] = [0, 0, 0]; for (let i = 0; i < 3 * RATE; i++) { const a = whole.l[4 * RATE + i], b = late.l[i]; xy += a * b; xx += a * a; yy += b * b; }
  assert.ok(xy / Math.sqrt(xx * yy) > 0.8, `alike ${(xy / Math.sqrt(xx * yy)).toFixed(2)}`);
});
