// The second look, for whoever has a beat already and time to think: the song's notes, its key, what its bass stands on, where its
// parts begin, and which few bars of it one goes home with. It adds what it finds to what is known (glance.js).

import { clamp } from "../players/dsp.js";
import { Fft, hann } from "./fft.js";
import { RATE } from "./file.js";
import { CELLS, barred, like, mean, single } from "./glance.js";

const BY = 4, N = 4096, HOP = 1024, OWN = RATE / BY;
export const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], phrygian: [0, 1, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10] };
/** How gladly one believes a key of a song: what is rare has to be plain to hear. */
const BELIEVED = { major: 0, minor: 0, harmonic: -0.03, phrygian: -0.05, dorian: -0.04 };

/** The song at a quarter of its rate, with nothing left that would fold over. */
export function* thinned(x) {
  const half = 24, taps = Float64Array.from({ length: 2 * half + 1 }, (_, i) => { const u = i - half, w = 0.54 + 0.46 * Math.cos((Math.PI * u) / (half + 1)); return (w * (u ? Math.sin((Math.PI * u * 0.9) / BY) / (Math.PI * u) : 0.9 / BY)); });
  const out = new Float32Array(Math.floor(x.length / BY));
  for (let i = 0; i < out.length; i++) { let s = 0; const at = i * BY - half; for (let k = 0; k <= 2 * half; k++) s += (x[at + k] ?? 0) * taps[k]; out[i] = s; if (i % 100000 === 0) yield i / out.length; }
  return out;
}

/** Which of the twelve notes sound in each beat, above and in the bass, and how far the band is tuned from ours, in semitones. */
function* noted(small, beats, count) {
  const fft = new Fft(N), look = hann(N), re = new Float64Array(N), im = new Float64Array(N), many = Math.ceil(small.length / HOP), peaks = [];
  let [cs, sn] = [0, 0];
  const mags = [new Float64Array(1300), new Float64Array(1300)];
  for (let t = 0; t < many; t += 2) {
    for (let i = 0; i < N; i++) { const a = t * HOP - N / 2 + i; re[i] = (small[a] ?? 0) * look[i]; im[i] = (small[a + HOP] ?? 0) * look[i]; }
    fft.run(re, im);
    for (let who = 0; who < 2; who++) {
      const m = mags[who], here = [];
      let top = 0;
      for (let i = 8; i < 1300; i++) { const j = N - i; m[i] = who ? Math.hypot(im[i] + im[j], re[i] - re[j]) : Math.hypot(re[i] + re[j], im[i] - im[j]); if (m[i] > top) top = m[i]; }
      for (let i = 11; i < 1290; i++) if (m[i] > m[i - 1] && m[i] >= m[i + 1] && m[i] > 0.03 * top) {
        const [a, b, c] = [m[i - 1], m[i], m[i + 1]].map((x) => Math.log(x + 1e-9)), d = clamp((0.5 * (a - c)) / (a - 2 * b + c || -1), -0.5, 0.5), midi = 69 + 12 * Math.log2(((i + d) * OWN) / N / 440), much = Math.sqrt(m[i]);
        here.push(midi, much);
        if (midi > 52) { cs += much * Math.cos(2 * Math.PI * midi); sn += much * Math.sin(2 * Math.PI * midi); }
      }
      peaks.push(here);
    }
    if (t % 100 === 0) yield t / many;
  }
  const tuning = Math.atan2(sn, cs) / (2 * Math.PI), chroma = Array.from({ length: count }, () => new Float32Array(12)), bass = Array.from({ length: count }, () => new Float32Array(12));
  for (let b = 0; b < count; b++) {
    const a = clamp(Math.round(beats[b] / BY / HOP + 0.7), 0, many - 1), z = clamp(Math.round(beats[b + 1] / BY / HOP - 0.2), a + 1, many);
    for (let t = a; t < z; t++) for (let i = 0, here = peaks[t]; i < here.length; i += 2) {
      const midi = here[i] - tuning, pc = ((Math.round(midi) % 12) + 12) % 12;
      if (midi > 47 && midi < 90) chroma[b][pc] += here[i + 1];
      if (midi < 55) bass[b][pc] += here[i + 1] * (midi < 44 ? 1 : 0.5);
    }
  }
  return { chroma, bass, tuning };
}

function keyOf(chroma, bass) {
  const summed = (rows) => { const all = new Float32Array(12); for (const c of rows) { const s = mean(c) || 1; for (let i = 0; i < 12; i++) all[i] += c[i] / s; } return all; }, off = (v) => { const m = mean(v); return Array.from(v, (x) => x - m); };
  const own = off(summed(chroma)), low = off(summed(bass)), feet = off([1, 0, 0.1, 0.2, 0, 0.3, 0, 0.6, 0.15, 0, 0.15, 0]);
  let best = { tonic: 9, mode: "minor", sure: -2 };
  for (const [mode, scale] of Object.entries(SCALES)) for (let k = 0; k < 12; k++) {
    // Its home, its fifth and its third stand out of the scale, and the scale out of what is not in it.
    const face = off(Array.from({ length: 12 }, (_, i) => { const d = (i - k + 12) % 12; return d === 0 ? 6.2 : d === 7 ? 5 : d === scale[2] ? 4.5 : scale.includes(d) ? 3.4 : 1.9; }));
    const sure = like(own, face) + 0.35 * like(low, off(Array.from({ length: 12 }, (_, i) => feet[(i - k + 12) % 12]))) + BELIEVED[mode];
    if (sure > best.sure) best = { tonic: k, mode, sure };
  }
  return best;
}

/** The note the bass stands on in each half bar (each bar of a waltz), 0 to 11: what sounds lowest, if a chord can stand on it, and rather the last one than a new one. */
function rooted({ first, meter, count }, chroma, bass, key) {
  const long = meter === 3 ? 3 : 2, scale = new Set(SCALES[key.mode].map((s) => (key.tonic + s) % 12)), many = Math.ceil((count + long) / long), from = (first % long) - long, out = new Int8Array(count);
  const said = Array.from({ length: many + 1 }, (_, k) => {
    const c = new Float32Array(12), b = new Float32Array(12);
    for (let i = 0; i < long; i++) { const at = from + k * long + i; if (at >= 0 && at < count) for (let p = 0; p < 12; p++) { c[p] += chroma[at][p]; b[p] += bass[at][p]; } }
    const cs = Math.max(...c) || 1, bs = Math.max(...b) || 1;
    return Array.from({ length: 12 }, (_, p) => b[p] / bs + 0.35 * (c[p] / cs) + 0.25 * (c[(p + 7) % 12] / cs) + 0.15 * (Math.max(c[(p + 3) % 12], c[(p + 4) % 12]) / cs) + (scale.has(p) ? 0.25 : 0));
  });
  let best = said[0]; const back = [];
  for (const row of said.slice(1)) { const i = best.indexOf(Math.max(...best)), stay = best[i] - 0.25; back.push(best.map((x, p) => (x >= stay ? p : i))); best = row.map((x, p) => x + Math.max(best[p], stay)); }
  let p = best.indexOf(Math.max(...best));
  for (let k = said.length - 1; k >= 0; k--) { for (let i = 0; i < long; i++) { const at = from + k * long + i; if (at >= 0 && at < count) out[at] = p; } if (k) p = back[k - 1][p]; }
  return out;
}

/** Where each stands among all: 0 for the least, 1 for the most. */
export function ranked(all) { const s = Float64Array.from(all).sort(), n = Math.max(1, s.length - 1); return Array.from(all, (x) => { let [a, z] = [0, s.length]; while (a < z) { const m = (a + z) >> 1; if (s[m] < x) a = m + 1; else z = m; } let b = a; while (b < n && s[b + 1] === x) b++; return (a + b) / 2 / n; }); }

/**
 * Its bars: `faces` what each sounds like, `alike(a, b)`. Its `parts`, `{ bar, bars, loud, again }`: where what is heard or how loud it is changes for good.
 * And `hooks`: every place where four bars begin, with how much they are what one remembers: said again and again, loud, sung, and not all one note.
 */
export function formed(known) {
  const { bars, meter, first } = known, faces = Array.from({ length: bars }, (_, bar) => {
    const v = new Float32Array(meter * (12 + 2 * CELLS));
    for (let b = 0; b < meter; b++) {
      const c = known.of("chroma", bar * meter + b), s = Math.hypot(...c) || 1;
      for (let i = 0; i < 12; i++) v[b * 12 + i] = c[i] / s;
      for (let q = 0; q < CELLS; q++) { v[12 * meter + b * 2 * CELLS + q] = 0.22 * Math.min(2, known.cell("struck", bar * meter + b + q / CELLS)); v[12 * meter + b * 2 * CELLS + CELLS + q] = 0.22 * Math.min(2, known.cell("low", bar * meter + b + q / CELLS)); }
    }
    return v;
  });
  const loud = Float32Array.from({ length: bars }, (_, bar) => Math.sqrt(mean(Array.from({ length: meter }, (_, b) => known.of("loud", bar * meter + b) ** 2))));
  const alike = faces.map((a) => Float32Array.from(faces, (b) => like(a, b))), kin = (a, b, long = 4) => { let [s, n] = [0, 0]; for (let k = 0; k < long; k++) if (a + k < bars && b + k < bars) { s += alike[a + k][b + k]; n++; } return n ? s / n : 0; };
  // ---- Parts ----
  const near = (a, z, b, y) => { let [s, n] = [0, 0]; for (let i = Math.max(0, a); i < Math.min(bars, z); i++) for (let j = Math.max(0, b); j < Math.min(bars, y); j++) if (i !== j) { s += alike[i][j]; n++; } return n ? s / n : 1; };
  const turn = Float32Array.from({ length: bars + 1 }, (_, b) => {
    if (b < 2 || b > bars - 2) return 0;
    const wide = 4, before = mean(loud.slice(Math.max(0, b - wide), b)), after = mean(loud.slice(b, b + wide));
    return 1.6 * ((near(b - wide, b, b - wide, b) + near(b, b + wide, b, b + wide)) / 2 - near(b - wide, b, b, b + wide)) + Math.min(1.2, Math.abs(20 * Math.log10((after + 1e-3) / (before + 1e-3))) / 7);
  });
  // The way through the song on which parts begin where it turns, and are four, eight or sixteen bars long rather than five or seven.
  const best = new Float64Array(bars + 1).fill(-Infinity), from = new Int32Array(bars + 1); best[0] = 0;
  for (let b = 1; b <= bars; b++) for (let long = 2; long <= Math.min(24, b); long++) { const x = best[b - long] + turn[b] - 0.35 - (long % 8 === 0 ? 0 : long % 4 === 0 ? 0.05 : long % 2 === 0 ? 0.25 : 0.4) - (long < 4 ? 0.3 : 0); if (x > best[b]) { best[b] = x; from[b] = b - long; } }
  const parts = [];
  if (best[bars] === -Infinity) parts.push({ bar: 0, bars });
  else for (let b = bars; b > 0; b = from[b]) parts.unshift({ bar: from[b], bars: b - from[b] });
  for (const p of parts) p.loud = Math.sqrt(mean(loud.slice(p.bar, p.bar + p.bars).map((x) => x * x)));
  // ---- Hooks ----
  const sung = known.sung ?? null, hooks = [], long = 4;
  for (const p of parts) for (let bar = p.bar; bar < p.bar + p.bars && (bar + 2 <= bars || bar === 0); bar += 2) {
    const others = parts.flatMap((o) => Array.from({ length: Math.ceil(o.bars / 2) }, (_, k) => o.bar + 2 * k)).filter((b) => Math.abs(b - bar) >= long && b + 2 <= bars).map((b) => kin(bar, b)).sort((a, b) => b - a), face = new Float32Array(12);
    const beats = Array.from({ length: meter * long }, (_, b) => Math.min(known.count - first - 1, bar * meter + b));
    for (const b of beats) { const c = known.of("chroma", b), s = mean(c) || 1; for (let i = 0; i < 12; i++) face[i] += c[i] / s; }
    const moves = mean(beats.slice(1).map((b) => 1 - like(known.of("chroma", b), known.of("chroma", b - 1))));
    hooks.push({ bar, odd: (bar - p.bar) % 4, again: mean(others.slice(0, 3)), loud: mean(loud.slice(bar, bar + long)), moves, voice: sung ? mean(beats.map((b) => known.of("sung", b))) : 0 });
  }
  const [a, l, m, v] = ["again", "loud", "moves", "voice"].map((k) => ranked(hooks.map((h) => h[k])));
  hooks.forEach((h, i) => { h.much = 0.34 * a[i] + 0.3 * l[i] + 0.12 * m[i] + (sung ? 0.3 * v[i] : 0) - (h.odd ? 0.08 : 0) - (h.loud < 0.03 ? 1 : 0); });
  const hook = hooks.reduce((x, y) => (y.much > x.much + 1e-9 ? y : x), hooks[0]).bar;
  return { faces, barLoud: loud, parts, hooks, hook, rank: ranked(loud) };
}

/** Studies a song that has been glanced at. What it gives is to be added to what is known: `Object.assign(known, ...)`. */
export function* study(song, known) {
  const small = yield* thinned(yield* single(song)), { beats, count } = known, { chroma, bass, tuning } = yield* noted(small, beats, count);
  // A chord is what two beats have in common, against the two before.
  const turns = Float32Array.from({ length: count }, (_, b) => { if (b < 2 || b + 1 >= count) return 0; const two = (k) => chroma[k].map((x, i) => x + chroma[k + 1][i] + 0.7 * (bass[k][i] + bass[k + 1][i])); return 1 - like(two(b), two(b - 2)); });
  const more = { stage: 2, chroma, bass, tuning, ...barred(known, turns) }, seen = Object.assign(Object.create(Object.getPrototypeOf(known)), known, more), key = keyOf(chroma, bass);
  Object.assign(seen, { key, roots: rooted(seen, chroma, bass, key) });
  return { ...more, key, roots: seen.roots, ...formed(seen) };
}
