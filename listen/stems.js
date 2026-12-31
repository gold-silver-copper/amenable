// The song as four things that can be read by themselves: all of it, its voice, its drums, and its bed, which is what is left.
// Voice and drums come from the net (net/parts.js). Without it they are guessed at here: what is struck stands upright in a
// spectrum and what is held lies flat (Fitzgerald 2010), and whoever leads stands in the middle.

import { Fft, hann } from "../net/fft.js";
import { RATE } from "../net/file.js";

/** How loud the loud half of a song is made before anything is done to it (its mean square): so all numbers after this mean the same for all songs. */
const LEVEL = 0.12 ** 2;
/** A guessed part is kept in 16 bits. */
const GRAIN = 1 / 8192;

/** What a stem is read from: `[{ l, r, g }]`, which are added. */
export class Stems {
  constructor({ l, r }, parts) {
    let bad = false, top = 0;
    for (let i = 0; i < l.length; i++) { const x = Math.abs(l[i]) + Math.abs(r[i]); if (!(x < 1e6)) { bad = true; break; } if (x > top) top = x; }
    // (A damaged file may hold what is no number. The song itself is not touched.)
    if (bad) { [l, r] = [l, r].map((x) => x.map((y) => (Math.abs(y) < 1e6 ? y : 0))); for (let i = 0; i < l.length; i++) top = Math.max(top, Math.abs(l[i]) + Math.abs(r[i])); }
    this.length = l.length; this.silent = top < 1e-4; this.gain = this.silent ? 0 : Math.sqrt(LEVEL / loudHalf(l, r)); this.guessed = !parts;
    this.song = { l, r, g: 1 };
    if (parts) this.told(parts);
  }
  /** Takes the two parts, wherever they are from. */
  told({ voice, drums, guessed = false }) {
    const side = ({ l, r, grain = 1 }) => ({ l, r, g: grain });
    this.guessed = guessed; this.voice = side(voice); this.drums = side(drums);
    const { gain, song, voice: v, drums: d } = this, by = (x, much) => ({ l: x.l, r: x.r, g: x.g * gain * much });
    this.of = { song: [by(song, 1)], voice: [by(v, 1)], drums: [by(d, 1)], bed: [by(song, 1), by(v, -1), by(d, -1)], band: [by(song, 1), by(d, -1)] };
  }
  /** `n` samples from `at` on of a stem, both sides together, times a window. */
  window(name, at, shape, out) {
    out.fill(0);
    for (const { l, r, g } of this.of[name]) {
      const h = g * 0.5, from = Math.max(0, -at), to = Math.min(shape.length, this.length - at);
      for (let i = from; i < to; i++) out[i] += (l[at + i] + r[at + i]) * h * shape[i];
    }
    return out;
  }
  /** Both sides of a stretch of a stem, as sound. */
  cut(name, at, n) {
    const L = new Float32Array(n), R = new Float32Array(n);
    for (const { l, r, g } of this.of[name]) for (let i = Math.max(0, -at), to = Math.min(n, this.length - at); i < to; i++) { L[i] += l[at + i] * g; R[i] += r[at + i] * g; }
    return [L, R];
  }
}

/** The mean square of the louder half of it, in pieces of a fifth of a second. */
function loudHalf(l, r) {
  const n = RATE / 5, all = [];
  for (let a = 0; a < l.length; a += n) { let e = 0, k = 0; for (let i = a; i < Math.min(l.length, a + n); i += 3, k++) e += l[i] * l[i] + r[i] * r[i]; all.push(e / (2 * k)); }
  all.sort((a, b) => b - a);
  const half = all.slice(0, Math.max(1, all.length >> 1));
  return half.reduce((a, b) => a + b, 0) / half.length || 1;
}

const N = 2048, HOP = 512, BINS = N / 2 + 1, WIDE = 8;
/** The middle one of some numbers that come and go. (A new one is put in before the old one is let go: there is room for one more.) */
class Middle {
  constructor(n) { this.sorted = new Float32Array(n + 1); this.have = 0; }
  clear() { this.have = 0; }
  put(x) { const { sorted } = this; let i = this.have++; while (i && sorted[i - 1] > x) { sorted[i] = sorted[i - 1]; i--; } sorted[i] = x; }
  drop(x) { const { sorted } = this; let i = 0; while (i < this.have - 1 && sorted[i] !== x) i++; this.have--; for (; i < this.have; i++) sorted[i] = sorted[i + 1]; }
  get value() { return this.sorted[this.have >> 1]; }
}

/** Guesses at the voice and the drums, `{ voice, drums, guessed }`. A generator: it yields how far it is. */
export function* guessed({ l, r }) {
  const looks = Math.ceil(l.length / HOP) + 4, ring = 2 * WIDE + 1, shape = hann(N), fft = new Fft(N);
  const out = [0, 1, 2, 3].map(() => new Int16Array(l.length)), carry = [0, 1, 2, 3].map(() => new Float64Array(N));
  // The last looks: their loudness, and what they are made of.
  const mags = Array.from({ length: ring }, () => new Float32Array(BINS)), specs = Array.from({ length: ring }, () => [new Float64Array(N), new Float64Array(N)]);
  const over = Array.from({ length: BINS }, () => { const m = new Middle(ring); for (let i = 0; i < ring; i++) m.put(0); return m; }), up = new Middle(ring), upright = new Float32Array(BINS);
  const [ar, ai, br, bi] = [0, 1, 2, 3].map(() => new Float64Array(N)), unit = 1 / (N * 1.5 * GRAIN);
  for (let t = 0; t < looks + WIDE; t++) {
    const now = t % ring, [re, im] = specs[now], mag = mags[now];
    for (let i = 0, k = (t - 2) * HOP; i < N; i++, k++) { re[i] = k >= 0 && k < l.length ? l[k] * shape[i] : 0; im[i] = k >= 0 && k < l.length ? r[k] * shape[i] : 0; }
    fft.run(re, im);
    for (let f = 0; f < BINS; f++) {
      const g = (N - f) % N, m = Math.sqrt((re[f] ** 2 + im[f] ** 2 + re[g] ** 2 + im[g] ** 2) / 2);
      over[f].drop(mag[f]); mag[f] = m; over[f].put(m);
    }
    const mid = t - WIDE;
    if (mid < 0) continue;
    // The look in the middle of those is known from both sides now.
    const [x, y] = specs[mid % ring], own = mags[mid % ring];
    up.clear();
    for (let f = -WIDE; f < BINS; f++) { if (f + WIDE < BINS) up.put(own[f + WIDE]); if (f - WIDE - 1 >= 0) up.drop(own[f - WIDE - 1]); if (f >= 0) upright[f] = up.value; }
    for (let f = 0; f < BINS; f++) {
      const g = (N - f) % N, h = over[f].value, p = upright[f], struck = (p * p) / (p * p + 1.4 * h * h + 1e-12);
      // The left side and the right, as they were before they went through one transform.
      const lr = (x[f] + x[g]) / 2, li = (y[f] - y[g]) / 2, rr = (y[f] + y[g]) / 2, ri = (x[g] - x[f]) / 2;
      const both = lr * lr + li * li + rr * rr + ri * ri, alike = both > 1e-12 ? clamp01((2 * (lr * rr + li * ri)) / both) : 0, hz = (f * RATE) / N;
      const band = clamp01((hz - 160) / 120) * clamp01((7500 - hz) / 2500), lead = (1 - struck) * alike ** 6 * band;
      ar[f] = x[f] * struck; ai[f] = y[f] * struck; br[f] = x[f] * lead; bi[f] = y[f] * lead;
      if (g !== f) { ar[g] = x[g] * struck; ai[g] = y[g] * struck; br[g] = x[g] * lead; bi[g] = y[g] * lead; }
    }
    fft.run(ai, ar); fft.run(bi, br);
    const at = (mid - 2) * HOP;
    [br, bi, ar, ai].forEach((part, s) => {
      const c = carry[s], o = out[s];
      for (let i = 0; i < N; i++) c[i] += part[i] * shape[i];
      for (let i = 0; i < HOP; i++) if (at + i >= 0 && at + i < o.length) { const v = c[i] * unit; o[at + i] = v > 32767 ? 32767 : v < -32767 ? -32767 : v; }
      c.copyWithin(0, HOP); c.fill(0, N - HOP);
    });
    if (!(t & 63)) yield t / (looks + WIDE);
  }
  return { voice: { l: out[0], r: out[1], grain: GRAIN }, drums: { l: out[2], r: out[3], grain: GRAIN }, guessed: true };
}
const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
