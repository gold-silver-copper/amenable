// The song looked at a hundred times a second: of the voice, the drums and the bed how loud each is, where in the spectrum, what is new in it
// and what note it is on; and five times slower, but more sharply, which notes sound together.

import { Fft, hann } from "../net/fft.js";
import { RATE } from "../net/file.js";

/** Samples between two looks, and looks a second. */
export const HOP = 480, FPS = RATE / HOP;
const N = 2048, SUB = 3;
/** The eight bands a timbre is told by, in Hz; each is three to whoever looks for what is new. */
export const EDGES = [30, 90, 200, 450, 1000, 2200, 4500, 9000, 16000], BANDS = 8;
export const PARTS = ["voice", "drums", "bed"];
/** The fewest dB anything has. */
export const NOTHING = -100;
const dB = (x) => (x > 1e-10 ? 10 * Math.log10(x) : NOTHING);

/** `{ count, voice, drums, bed }`; each of those has `level` (dB), `bands` (dB, eight a look), `fresh`, `low`, `mid`, `top` (what is new in all, under 200 Hz, between, over 4500), `midi` and `sure` (its note). A generator. */
export function* looked(stems) {
  const count = Math.max(1, Math.floor(stems.length / HOP)), all = { count };
  for (const p of PARTS) all[p] = { level: new Float32Array(count).fill(NOTHING), bands: new Float32Array(count * BANDS).fill(NOTHING), fresh: new Float32Array(count), low: new Float32Array(count), mid: new Float32Array(count), top: new Float32Array(count), midi: new Float32Array(count), sure: new Float32Array(count) };
  const shape = hann(N), fft = new Fft(N), re = new Float64Array(N), im = new Float64Array(N), many = BANDS * SUB, unit = 2 / (N * N * 0.375);
  const lines = Array.from({ length: many + 1 }, (_, k) => { const b = Math.floor(k / SUB), a = EDGES[b]; return k === many ? EDGES[BANDS] : a * (EDGES[b + 1] / a) ** ((k % SUB) / SUB); }).map((f) => Math.max(1, Math.round((f * N) / RATE)));
  for (let k = 1; k <= many; k++) lines[k] = Math.max(lines[k], lines[k - 1] + 1);
  // What each band was one look and two looks ago.
  const past = PARTS.map(() => [new Float64Array(many), new Float64Array(many)]), energy = new Float64Array(many), pitched = tuned();
  const put = (part, k, t, power) => {
    const o = all[part], [one, two] = past[k];
    let sum = 0;
    for (let b = 0; b < many; b++) { let e = 0; for (let f = lines[b]; f < lines[b + 1]; f++) e += power(f); energy[b] = e * unit; sum += energy[b]; }
    o.level[t] = dB(sum);
    let [low, mid, top] = [0, 0, 0];
    for (let b = 0; b < many; b++) {
      const x = Math.log(1 + 1e5 * energy[b]), up = x - Math.min(two[b], one[b] + 0.3);
      if (up > 0) { if (b < 2 * SUB) low += up; else if (b < 6 * SUB) mid += up; else top += up; }
      two[b] = one[b]; one[b] = x;
    }
    o.low[t] = low; o.mid[t] = mid; o.top[t] = top; o.fresh[t] = low + mid + top;
    for (let b = 0; b < BANDS; b++) o.bands[t * BANDS + b] = dB(energy[SUB * b] + energy[SUB * b + 1] + energy[SUB * b + 2]);
  };
  for (let t = 0; t < count; t++) {
    const at = t * HOP - N / 2;
    stems.window("voice", at, shape, re); stems.window("drums", at, shape, im);
    fft.run(re, im);
    // (Two sounds went through one transform: what is even in it is the one, and what is odd the other.)
    put("voice", 0, t, (f) => ((re[f] + re[N - f]) ** 2 + (im[f] - im[N - f]) ** 2) / 4);
    put("drums", 1, t, (f) => ((re[f] - re[N - f]) ** 2 + (im[f] + im[N - f]) ** 2) / 4);
    stems.window("bed", at, shape, re); im.fill(0);
    fft.run(re, im);
    put("bed", 2, t, (f) => re[f] ** 2 + im[f] ** 2);
    if (all.voice.level[t] > -55 || all.bed.level[t] > -55) pitched(stems, t, all);
    if (!(t & 127)) yield t / count;
  }
  return all;
}

/** Tells the note of the voice and of the bed by how like itself each is a period later (Boersma 1993), at half the rate. */
function tuned() {
  const M = 1024, F = 2048, own = RATE / 2, shape = new Float64Array(2 * M).fill(1), taper = hann(M), a = new Float64Array(2 * M), b = new Float64Array(2 * M), fft = new Fft(F), re = new Float64Array(F), im = new Float64Array(F);
  const least = Math.floor(own / 1050), most = Math.ceil(own / 75), alike = new Float64Array(most + 2);
  // How much of itself the taper keeps under each shift.
  for (let k = 0; k < alike.length; k++) { let s = 0; for (let i = 0; i + k < M; i++) s += taper[i] * taper[i + k]; alike[k] = s; }
  for (let k = alike.length - 1; k >= 0; k--) alike[k] /= alike[0];
  const cut = [90, 170].map((f) => Math.round((f * F) / own));
  return (stems, t, all) => {
    const at = t * HOP - M;
    stems.window("voice", at, shape, a); stems.window("bed", at, shape, b);
    re.fill(0); im.fill(0);
    for (let i = 0; i < M; i++) { re[i] = 0.5 * (a[2 * i] + a[2 * i + 1]) * taper[i]; im[i] = 0.5 * (b[2 * i] + b[2 * i + 1]) * taper[i]; }
    fft.run(re, im);
    for (let f = 0; f <= F / 2; f++) {
      const g = (F - f) % F, v = f < cut[0] ? 0 : ((re[f] + re[g]) ** 2 + (im[f] - im[g]) ** 2) / 4, w = f < cut[1] ? 0 : ((re[f] - re[g]) ** 2 + (im[f] + im[g]) ** 2) / 4;
      re[f] = re[g] = v; im[f] = im[g] = w;
    }
    fft.run(re, im);
    [[re, all.voice], [im, all.bed]].forEach(([r, o]) => {
      if (!(r[0] > 1e-9)) return;
      let [best, lag] = [0, 0];
      const like = (k) => r[k] / (r[0] * alike[k]);
      for (let k = least; k < most; k++) {
        const y = like(k);
        // (Of two that are as good the shorter is meant.)
        if (y > like(k - 1) && y >= like(k + 1) && y - 0.02 * Math.log2(k / least) > best) { best = y - 0.02 * Math.log2(k / least); lag = k; }
      }
      if (!lag) return;
      const x = like(lag - 1), y = like(lag), z = like(lag + 1), bend = x - 2 * y + z, exact = lag + (Math.abs(bend) > 1e-12 ? (0.5 * (x - z)) / bend : 0);
      o.midi[t] = 69 + 12 * Math.log2(own / exact / 440); o.sure[t] = Math.min(1, y);
    });
  };
}

/** Looks a second at the notes, and places in an octave they are sorted into: five to a semitone. */
export const SLOW = 20, FINE = 60;
/** Which notes sound together: `{ count, notes, lows }`, sixty places of an octave a look, of all that is no drum, and of what lies under 200 Hz. A generator. */
export function* chorded(stems) {
  const M = 8192, hop = RATE / SLOW, count = Math.max(1, Math.floor(stems.length / hop)), shape = hann(M), fft = new Fft(M), re = new Float64Array(M), im = new Float64Array(M), mag = new Float64Array(M / 2);
  const notes = new Float32Array(count * FINE), lows = new Float32Array(count * FINE), from = Math.floor((38 * M) / RATE), to = Math.ceil((2400 * M) / RATE);
  for (let t = 0; t < count; t += 2) {
    // (Two looks in one transform.)
    stems.window("band", t * hop - M / 2, shape, re); stems.window("band", (t + 1) * hop - M / 2, shape, im);
    fft.run(re, im);
    for (let half = 0; half < 2 && t + half < count; half++) {
      let sum = 0;
      for (let f = from - 1; f <= to + 1; f++) { const g = M - f; mag[f] = half ? Math.hypot(re[f] - re[g], im[f] + im[g]) : Math.hypot(re[f] + re[g], im[f] - im[g]); sum += mag[f]; }
      const floor = (1.5 * sum) / (to - from) + 0.02, row = (t + half) * FINE;
      for (let f = from; f <= to; f++) {
        const x = mag[f - 1], y = mag[f], z = mag[f + 1];
        if (y < floor || y < x || y <= z) continue;
        const a = Math.log(x + 1e-9), b = Math.log(y + 1e-9), c = Math.log(z + 1e-9), hz = ((f + (0.5 * (a - c)) / (a - 2 * b + c || 1)) * RATE) / M, place = 5 * (69 + 12 * Math.log2(hz / 440)), k = ((Math.round(place) % FINE) + FINE) % FINE;
        if (hz > 70) notes[row + k] += Math.sqrt(y) * (hz > 1200 ? 0.5 : 1);
        if (hz < 210) lows[row + k] += Math.sqrt(y) * (hz < 45 ? 0.5 : 1);
      }
    }
    if (!(t & 63)) yield t / count;
  }
  return { count, notes, lows };
}
