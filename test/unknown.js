// What the critic does not know: measures made for the comparison and used by nothing in the app. None shares a feature with him.
import { Fft, hann } from "../song/fft.js";
import { listen } from "../song/listen.js";
import { deflateRawSync } from "node:zlib";
const RATE = 48000;

/** Sixty semitones from 130 Hz, a look each tenth of a second, whitened: what a machine that names songs would go by. */
export function looks(l, r, semis = 0) {
  const N = 8192, hop = 4800, fft = new Fft(N), w = hann(N), out = [];
  for (let at = 0; at + N <= l.length; at += hop) {
    const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (l[at + i] + r[at + i]) * w[i]; fft.run(re, im);
    const v = new Float32Array(60); for (let k = 0; k < 60; k++) { const f = 130.8 * 2 ** ((k + semis) / 12), a = Math.max(1, Math.round((f * 2 ** (-0.4 / 12) * N) / RATE)), b = Math.max(a, Math.round((f * 2 ** (0.4 / 12) * N) / RATE)); for (let i = a; i <= b; i++) v[k] = Math.max(v[k], Math.hypot(re[i], im[i])); }
    const y = v.map((x) => Math.log(1e-3 + x)), m = y.map((_, k) => { let s = 0, n = 0; for (let j = Math.max(0, k - 5); j <= Math.min(59, k + 5); j++) { s += y[j]; n++; } return s / n; }), z = y.map((x, k) => Math.max(0, x - m[k])), long = Math.sqrt(z.reduce((s, x) => s + x * x, 0)) || 1; out.push(z.map((x) => x / long));
  }
  return out;
}
const best = (x, all) => { let top = 0; for (const y of all) { let s = 0; for (let k = 0; k < 60; k++) s += x[k] * y[k]; if (s > top) top = s; } return top; };
/** How often a tenth of a second of a remix is more like some place in its own song than like any in another: 0.5 by chance. `own` and `other` are `looks`. */
export function named(l, r, semis, own, other) { const mine = looks(l, r, semis), n = Math.min(own.length, other.length), a = own.slice(0, n), b = other.slice(0, n); return mine.reduce((s, x) => s + (best(x, a) > best(x, b) ? 1 : 0), 0) / (mine.length || 1); }
/** How well somebody who only hears the remix finds its beat: 1 where it is the pace it was made at, or half or twice that, to a hundredth; and how sure he is. */
export function followed(l, r, tempo) { const h = listen({ l, r }), off = Math.min(...[0.5, 1, 2].map((k) => Math.abs(Math.log2(h.bpm / tempo / k)))); return { right: off < 0.02 ? 1 : 0, sure: h.sure, bpm: h.bpm }; }
/** How much there is in it: what is left of its loudness in eight bands and thirtieths of a second, in steps of 6 dB, once all that comes again is taken out (bits each). A machine gun has little of it; noise is nearly still. */
export function told(l, r) {
  const hop = 1600, bands = [0.01, 0.03, 0.08, 0.2, 0.4, 0.7], n = Math.floor(l.length / hop), rows = bands.map(() => new Uint8Array(n)), low = bands.map(() => 0);
  for (let t = 0; t < n; t++) { const e = bands.map(() => 0); for (let i = t * hop; i < (t + 1) * hop; i++) { let x = l[i] + r[i]; for (let b = bands.length - 1; b >= 0; b--) { low[b] += (x - low[b]) * bands[b]; const high = x - low[b]; e[b] += high * high; x = low[b]; } } e.forEach((v, b) => { rows[b][t] = Math.max(0, Math.round((10 * Math.log10(v / hop + 1e-6) + 60) / 6)); }); }
  const all = Buffer.concat(rows.map((x) => Buffer.from(x))); return (8 * deflateRawSync(all, { level: 9 }).length) / all.length;
}
/** What two remixes sound like, for how unlike they are: their looks' mean and their rhythm. */
export function apart(a, b) { const f = ({ l, r }) => { const hop = 960, e = []; for (let i = 0; i + hop <= l.length; i += hop) { let s = 0; for (let k = i + 1; k < i + hop; k++) { const d = l[k] + r[k] - l[k - 1] - r[k - 1]; s += d * d; } e.push(Math.log(1e-7 + s / hop)); } const m = e.reduce((x, y) => x + y, 0) / e.length; return e.map((x) => x - m); }, x = f(a), y = f(b), n = Math.min(x.length, y.length); let [xy, xx, yy] = [0, 0, 0]; for (let i = 0; i < n; i++) { xy += x[i] * y[i]; xx += x[i] ** 2; yy += y[i] ** 2; } return 1 - xy / Math.sqrt(xx * yy || 1); }
