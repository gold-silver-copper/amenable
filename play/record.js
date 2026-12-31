// A break: two bars somebody plays in a room, recorded at a pace of his own and then run at the remix's. So it is higher and quicker than anybody drums.

import { RATE } from "../song/file.js";
import { Biquad, Noise, Svf, keep, soft } from "../sound/dsp.js";
import { Band } from "../sound/drums.js";
import { between } from "../sound/tape.js";

/** How loud a tape is where it is loud: 20 ms of it, by the mean of its squares. */
const LOUD = 0.18;
const kept = new Map(), MOST = 40;

/** `{ kit, strokes, bpm }` as `[left, right]`, `2 * n` sixteenths of `step` samples, and a few more of its beginning. `worn` is how often it was copied, 0 to 2. */
export function record({ kit, strokes, bpm }, step, n, worn = 0) {
  const key = JSON.stringify([kit, strokes, bpm, step, n, worn]);
  if (kept.has(key)) { const x = kept.get(key); kept.delete(key); kept.set(key, x); return x; }
  const own = Math.round((60 * RATE) / bpm / 4), len = 2 * n * own, band = new Band(kit, RATE), L = new Float32Array(len), R = new Float32Array(len), before = n * own;
  const all = [...strokes.filter((e) => e.at >= n).map((e) => ({ ...e, at: e.at - 2 * n })), ...strokes].map((e) => ({ hit: e.hit, vel: e.vel, n: 2 * own, f: Math.round(e.at * own) })).sort((a, b) => a.f - b.f);
  // (Its last bar is played before its first, unkept: so what rings over the end is there at the beginning.)
  const past = [0, 1].map(() => new Float32Array(before));
  let at = -before;
  const go = (to) => { while (at < to) { const m = Math.min(at < 0 ? 0 : len, to), k = at < 0 ? at + before : at; band.run(at < 0 ? past[0] : L, at < 0 ? past[1] : R, k, k + m - at); at = m; } };
  for (const e of all) { go(Math.min(len, e.f)); band.note(e); }
  go(len);
  // Into a tired compressor, and onto tape.
  const fall = keep(0.09, RATE), rise = keep(0.002, RATE), hiss = new Noise(9), tops = [0, 1].map(() => new Svf(RATE, 17500 - 5200 * worn, 0.7)), floor = [0, 1].map(() => new Biquad(RATE, "high", 46, 0.7));
  let level = 0;
  for (let i = 0; i < len; i++) {
    const x = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    level = x + (level - x) * (x > level ? rise : fall);
    const g = (1.6 + 0.6 * worn) / (0.35 + level * (1 + 0.5 * worn)), z = hiss.next() * 0.0012 * worn;
    L[i] = tops[0].run(soft(floor[0].run(L[i]) * g + z)); R[i] = tops[1].run(soft(floor[1].run(R[i]) * g + z));
  }
  // At the remix's pace.
  const size = 2 * n * step, out = [new Float32Array(size + 8), new Float32Array(size + 8)], by = len / size;
  [L, R].forEach((x, s) => { const y = out[s]; for (let i = 0; i < size; i++) { const p = i * by, k = p | 0; y[i] = k + 2 < len ? between(x, k, p - k) : x[k]; } });
  let best = 0;
  for (let i = 0; i + 960 <= size; i += 960) { let e = 0; for (let k = i; k < i + 960; k++) e += 0.5 * (out[0][k] ** 2 + out[1][k] ** 2); best = Math.max(best, e / 960); }
  const g = LOUD / Math.sqrt(best || 1);
  for (const y of out) { for (let i = 0; i < size; i++) y[i] *= g; for (let i = 0; i < 8; i++) y[size + i] = y[i]; }
  kept.set(key, out);
  if (kept.size > MOST) kept.delete(kept.keys().next().value);
  return out;
}
