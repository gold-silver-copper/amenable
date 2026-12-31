// Ways a remix can go wrong, done to one on purpose: `{ l, r, meters }` as it was rendered, and how long a sixteenth is. Whoever judges must hear each of them.
import { Biquad, Noise, soft } from "../sound/dsp.js";
const RATE = 48000, each = (x, f) => ({ ...x, l: x.l.map((v, i) => f(v, i, 0)), r: x.r.map((v, i) => f(v, i, 1)) });
const through = (x, ...hows) => { const all = [0, 1].map(() => hows.map((h) => new Biquad(RATE, ...h))); return each(x, (v, i, s) => all[s].reduce((y, b) => b.run(y), v)); };
export const PLANTED = {
  // Everything after the first stroke at another pace than the grid: what is played is not where it should be.
  "off the beat": (x, step) => { const cut = Math.round(1.5 * step), n = x.l.length, by = 1.043; return { ...x, l: x.l.map((_, i) => x.l[Math.floor(i / by + cut) % n]), r: x.r.map((_, i) => x.r[Math.floor(i / by + cut) % n]) }; },
  "late": (x, step) => { const d = Math.round(0.5 * step); return each(x, (_, i, s) => (s ? x.r : x.l)[i - d] ?? 0); },
  "mud": (x) => through(x, ["low", 420, 0.8], ["peak", 260, 0.7, 9]),
  "flat": (x) => { let e = [0.1, 0.1]; return each(x, (v, i, s) => { e[s] += (Math.abs(v) - e[s]) * (Math.abs(v) > e[s] ? 0.2 : 0.004); return 0.5 * soft((v / (e[s] + 0.02)) * 1.8); }); },
  "clicks": (x) => each(x, (v, i) => (i % 9973 < 1 ? v + 0.55 : v)),
  "one bar": (x, step, n) => { const bar = n * step, from = 3 * bar; return each(x, (v, i, s) => (i < 2 * bar ? v : (s ? x.r : x.l)[from + ((i - 2 * bar) % bar)])); },
  "holes": (x, step) => each(x, (v, i) => (Math.floor(i / (7 * step)) % 2 ? 0 : v)),
  "another song": (x, step, n, other) => ({ ...x, l: other.l, r: other.r }),
  "no drop": (x, step, n) => { const a = 2 * n * step; const k = Math.sqrt(x.l.subarray(a).reduce((s, v) => s + v * v, 0) / (x.l.length - a) / (x.l.subarray(0, a).reduce((s, v) => s + v * v, 1e-9) / a)); return each(x, (v, i) => (i < a ? soft(v * k) : v)); },
  "hiss": (x) => { const z = [new Noise(3), new Noise(4)]; return through(each(x, (v, i, s) => 0.5 * v + 0.22 * z[s].next()), ["high", 1500, 0.7]); },
};
