// Takes what is struck out of what sings. In a transform a held note is a line along time and
// a stroke is a line across all pitches: of each point of it one asks whether it stands out
// more from its neighbours in time or in pitch (Fitzgerald's medians, 2010). A drum in the
// track would fight with the breaks; so where they play there is less of it.
// Only those places are worked on that a remix has any use for.

import { clamp } from "../players/dsp.js";
import { Fft, hann } from "./fft.js";

const N = 4096, HOP = N / 4, BINS = N / 2 + 1, HALF = 8;
/** The most samples worked on at once, and what is taken on either side of a place. */
const PIECE = 48000 * 12, PAD = 3000;

/** The middle one of each and its `HALF` neighbours either way: `n` numbers from `at`, `by` apart. */
export function medians(x, at, by, n, half, out, to, step) {
  const size = 2 * half + 1, s = new Float32Array(size), value = (i) => x[at + clamp(i, 0, n - 1) * by];
  for (let j = 0; j < size; j++) s[j] = value(j - half);
  s.sort();
  for (let i = 0; i < n; i++) {
    out[to + i * step] = s[half];
    const old = value(i - half), next = value(i + half + 1);
    let k = 0;
    while (s[k] !== old) k++;
    if (next > old) while (k < size - 1 && s[k + 1] < next) { s[k] = s[k + 1]; k++; } else while (k > 0 && s[k - 1] > next) { s[k] = s[k - 1]; k--; }
    s[k] = next;
  }
}

/** Overlapping or touching stretches as one. */
const joined = (spans) => {
  const out = [];
  for (const [a, b] of [...spans].sort((x, y) => x[0] - y[0])) { const o = out.at(-1); if (o && a <= o[1]) o[1] = Math.max(o[1], b); else out.push([a, b]); }
  return out;
};

/** What is struck in some stretches of a track. */
export class Strokes {
  constructor(regions, share) { this.regions = regions; this.share = share; }
  /** The stretch that has a sample, or one that has none. */
  near(k) { for (const r of this.regions) if (k > r.from && k < r.from + r.size) return r; return NONE; }
}
const NONE = { from: 0, size: 0, l: new Float32Array(4), r: new Float32Array(4) };
export const NOTHING = new Strokes([], 0);

/** `spans` are `[from, to]` in samples. `share` is how much of what is there is struck, 0 to 1. */
export function* struckOf({ l, r }, spans) {
  const all = joined(spans.map(([a, b]) => [Math.max(0, Math.floor(Math.min(a, b)) - PAD), Math.min(l.length, Math.ceil(Math.max(a, b)) + PAD)]).filter(([a, b]) => b - a > 8));
  const whole = all.reduce((n, [a, b]) => n + b - a, 0), fft = new Fft(N), window_ = hann(N), re = new Float64Array(N), im = new Float64Array(N);
  const load = (at) => { for (let i = 0; i < N; i++) { const k = at + i, there = k >= 0 && k < l.length; re[i] = there ? l[k] * window_[i] : 0; im[i] = there ? r[k] * window_[i] : 0; } fft.run(re, im); };
  let [done, hits, sum] = [0, 0, 0];
  const regions = [];
  for (const [a, b] of all) {
    const region = { from: a, size: b - a, l: new Float32Array(b - a), r: new Float32Array(b - a) };
    for (let from = a; from < b; from += PIECE) {
      const to = Math.min(b, from + PIECE), first = Math.ceil((from - N + 1) / HOP) - HALF, many = Math.floor((to - 1) / HOP) + HALF - first + 1;
      const size = new Float32Array(many * BINS), held = new Float32Array(many * BINS), row = new Float32Array(BINS);
      // (Both sides in one transform. What one mask does to it, it does to either side.)
      for (let t = 0; t < many; t++) {
        load((first + t) * HOP);
        for (let i = 0; i < BINS; i++) { const j = (N - i) % N; size[t * BINS + i] = Math.sqrt(re[i] ** 2 + im[i] ** 2 + re[j] ** 2 + im[j] ** 2); }
        if (t % 16 === 0) yield (done + (0.3 * t * (to - from)) / many) / whole;
      }
      for (let i = 0; i < BINS; i++) { medians(size, i, BINS, many, HALF, held, i, BINS); if (i % 64 === 0) yield (done + (0.3 + (0.3 * i) / BINS) * (to - from)) / whole; }
      for (let t = HALF; t < many - HALF; t++) {
        const at = (first + t) * HOP;
        load(at);
        medians(size, t * BINS, 1, BINS, HALF, row, 0, 1);
        for (let i = 0; i < BINS; i++) {
          const p = row[i] ** 2, h = 1.4 * held[t * BINS + i] ** 2, m = p / (p + h + 1e-12), j = (N - i) % N;
          re[i] *= m; im[i] *= m;
          if (j !== i) { re[j] *= m; im[j] *= m; }
        }
        fft.run(im, re);
        // (Four windows, twice each, add up to one and a half.)
        for (let i = Math.max(0, from - at); i < Math.min(N, to - at); i++) { const g = window_[i] / (1.5 * N), k = at + i - a; region.l[k] += re[i] * g; region.r[k] += im[i] * g; }
        if (t % 16 === 0) yield (done + (0.6 + (0.4 * t) / many) * (to - from)) / whole;
      }
      done += to - from;
    }
    for (let i = 0; i < region.size; i++) { hits += region.l[i] ** 2 + region.r[i] ** 2; sum += l[a + i] ** 2 + r[a + i] ** 2; }
    const edge = Math.min(240, region.size >> 1);
    for (const x of [region.l, region.r]) for (let i = 0; i < edge; i++) { x[i] *= i / edge; x[x.length - 1 - i] *= i / edge; }
    regions.push(region);
  }
  return new Strokes(regions, sum ? hits / sum : 0);
}
