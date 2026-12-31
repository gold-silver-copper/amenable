// What an ear would notice, in numbers: how loud and how much louder than quiet, how much of it is on the beat, where it is torn, where it is empty.
import { Fft, hann } from "../net/fft.js";
import { RATE } from "../net/file.js";
import { loud } from "../play/render.js";

const middle = (x) => { const s = Float64Array.from(x).sort(); return s.length ? s[s.length >> 1] : 0; };
export const spread = (x, a, b) => { const s = Float64Array.from(x).sort(); return s[Math.floor(b * (s.length - 1))] - s[Math.floor(a * (s.length - 1))]; };

/** How much is new, every two hundredth of a second (over some 200 Hz). */
export function news(l, r) {
  const hop = 240, n = Math.floor(l.length / hop), out = new Float32Array(n);
  let [u, before] = [0, 0];
  for (let t = 0; t < n; t++) { let e = 0; for (let i = t * hop; i < (t + 1) * hop; i++) { const x = l[i] + r[i], y = x - u; u += y * 0.026; e += y * y; } const now = Math.log(1 + 300 * (e / hop)); out[t] = Math.max(0, now - before); before = now; }
  return out;
}
/** `{ peak, level, contrast, beat, off, clicks, holes, longest }` of a remix of a known pace: `beat` is how much more is struck on its eighths than elsewhere, `off` how many ms they lie beside them, `contrast` the dB between its loud and its quiet seconds. */
export function measured({ l, r }, bpm) {
  let peak = 0;
  for (let i = 0; i < l.length; i++) peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
  const second = [];
  for (let a = 0; a + RATE <= l.length; a += RATE) second.push(loud(l.subarray(a, a + RATE), r.subarray(a, a + RATE), RATE));
  const fresh = news(l, r), eighth = (30 * 200) / bpm, phases = new Float64Array(24);
  fresh.forEach((x, t) => { phases[Math.floor((((t / eighth) % 1) + 0.5 / 24) * 24) % 24] += x; });
  const all = phases.reduce((a, b) => a + b, 0) / 24, best = phases.indexOf(Math.max(...phases));
  // A tear: a step far over all that is about it, where there is no stroke (those begin on the thirty-seconds).
  let [clicks, strokes] = [0, 0];
  for (let i = 512, last = 0; i < l.length - 512; i++) { const d = Math.abs(l[i] - 2 * l[i - 1] + l[i - 2]); if (d < 0.12 || i - last < 480) continue; let [e, f] = [0, 0]; for (let k = 8; k < 200; k++) { e += Math.abs(l[i - k] - 2 * l[i - k - 1] + l[i - k - 2]); f += Math.abs(l[i + k] - 2 * l[i + k - 1] + l[i + k - 2]); } if (d > 14 * (e / 192) && d > 14 * (f / 192)) { const x = (i / RATE) * (bpm / 60) * 8, late = ((x - Math.round(x)) / 8) * (60 / bpm); if (late < -0.001 || late > 0.022) clicks++; else strokes++; last = i; } }
  let [holes, longest, now] = [0, 0, 0];
  for (let a = 0; a + 480 <= l.length - RATE; a += 480) { let e = 0; for (let i = a; i < a + 480; i += 2) e += l[i] ** 2 + r[i] ** 2; if (e / 480 < 1e-5) { now += 0.01; longest = Math.max(longest, now); } else { if (now > 0.12) holes++; now = 0; } }
  return { peak, level: loud(l, r, l.length), contrast: spread(second.slice(0, -2), 0.08, 0.92), beat: phases[best] / (all || 1), off: ((best > 12 ? best - 24 : best) / 24) * eighth * 5, clicks, strokes, holes, longest, quiet: middle(second.slice().sort((a, b) => a - b).slice(0, second.length >> 2)) };
}
/** How much of what two takes are made of they share, 0 to 1: their atoms, by how long each is heard. */
export function shared(a, b) {
  const by = ({ lights }) => { const m = new Map(); for (const [, n, id] of lights) m.set(id, (m.get(id) ?? 0) + n); return m; }, [x, y] = [by(a), by(b)];
  let [both, all] = [0, 0];
  for (const id of new Set([...x.keys(), ...y.keys()])) { const p = x.get(id) ?? 0, q = y.get(id) ?? 0; both += Math.min(p, q); all += Math.max(p, q); }
  return both / (all || 1);
}
/** How much of a take the song goes through whole: the share of its time in which a bar or more of who leads is unbroken. */
export function whole(score) {
  const bar = 4 * score.meter * score.step, on = new Uint8Array(Math.ceil(score.last / 480));
  for (const e of score.events) if (e.way && e.n >= 0.95 * bar && e.src === (score.sung ? "voice" : "bed")) on.fill(1, Math.floor(e.f / 480), Math.floor((e.f + e.n) / 480));
  return on.reduce((a, b) => a + b, 0) / on.length;
}

/** The bands a mix is judged by, in Hz, and how much of its loud half lies in each, dB against all of it. */
export const LINES = [30, 60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000];
export function balance({ l, r }) {
  const N = 4096, fft = new Fft(N), shape = hann(N), rows = [];
  for (let at = 0; at + N <= l.length; at += 3 * N) {
    const re = Float64Array.from(shape, (w, i) => w * l[at + i]), im = Float64Array.from(shape, (w, i) => w * r[at + i]), row = new Float64Array(LINES.length - 1);
    fft.run(re, im);
    for (let k = 0; k < row.length; k++) for (let f = Math.ceil((LINES[k] * N) / RATE); f < (LINES[k + 1] * N) / RATE; f++) row[k] += re[f] ** 2 + im[f] ** 2 + re[N - f] ** 2 + im[N - f] ** 2;
    rows.push(row);
  }
  const all = (x) => x.reduce((a, b) => a + b, 0), half = rows.sort((a, b) => all(b) - all(a)).slice(0, Math.ceil(rows.length / 2)), sum = LINES.slice(1).map((_, k) => half.reduce((s, x) => s + x[k], 0)), whole = all(sum) || 1;
  return sum.map((x) => 10 * Math.log10(x / whole + 1e-9));
}
