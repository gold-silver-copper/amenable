// Listens to a song once, and writes down what somebody has to know who wants to cut it up: where each beat is (and they drift), how many
// make a bar and which is the first, its key and its chords, where somebody sings and on which eighths a word begins, where it is
// loud, where it is quiet, and what it keeps coming back to.

import { Fft, hann } from "./fft.js";
import { PARTS } from "./tape.js";

const RATE = 48000;
/** Frames between two looks for strokes: a hundred a second. */
const STEP = 480, PER = RATE / STEP;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mean = (x) => { let s = 0; for (const y of x) s += y; return x.length ? s / x.length : 0; };
const db = (x) => 10 * Math.log10(x + 1e-12);
const sorted = (x) => Float64Array.from(x).sort();
/** The value under which so much of all lies. */
const under = (x, p) => { const y = sorted(x); return y.length ? y[Math.min(y.length - 1, Math.max(0, Math.round(p * (y.length - 1))))] : 0; };
const normal = (x) => { const m = mean(x), s = Math.sqrt(mean(x.map((y) => (y - m) ** 2))) || 1; return x.map((y) => (y - m) / s); };

// ---- Strokes ----

/** Bands by which a stroke is heard (Hz). */
const BANDS = [30, 60, 100, 160, 250, 400, 630, 1000, 1600, 2500, 4000, 6300, 10000, 16000];
/** Of one part of the tape: how much is new at each look, in all bands, in the low ones, and in the high ones; and how loud it is. */
function strokes([l, r], frames, grain) {
  const N = 1024, fft = new Fft(N), w = hann(N), looks = Math.floor(frames / STEP) + 1, re = new Float64Array(N), im = new Float64Array(N), many = BANDS.length - 1, bin = BANDS.map((f) => Math.max(1, Math.round((f * N) / RATE)));
  const flux = new Float32Array(looks), low = new Float32Array(looks), high = new Float32Array(looks), loud = new Float32Array(looks), past = Array.from({ length: 4 }, () => new Float32Array(many));
  // (Two looks to one transform.)
  for (let t = 0; t < looks; t += 2) {
    const a = t * STEP - N / 2, b = a + STEP;
    for (let i = 0; i < N; i++) { const p = a + i, q = b + i; re[i] = p >= 0 && p < frames ? (l[p] + r[p]) * grain * 0.5 * w[i] : 0; im[i] = q >= 0 && q < frames ? (l[q] + r[q]) * grain * 0.5 * w[i] : 0; }
    fft.run(re, im);
    for (let s = 0; s < 2 && t + s < looks; s++) {
      const now = past[(t + s) % 4], before = past[(t + s + 3) % 4], older = past[(t + s + 2) % 4], out = new Float32Array(many);
      let all = 0, sum = 0, lows = 0, highs = 0;
      for (let b = 0; b < many; b++) {
        let e = 0;
        for (let k = bin[b]; k < Math.max(bin[b] + 1, bin[b + 1]); k++) { const g = N - k, x = s ? (im[k] + im[g]) / 2 : (re[k] + re[g]) / 2, y = s ? (re[g] - re[k]) / 2 : (im[k] - im[g]) / 2; e += x * x + y * y; }
        all += e;
        out[b] = Math.log(1 + 400 * Math.sqrt(e / (N / 8)));
        const d = Math.max(0, out[b] - Math.max(before[b], 0.6 * before[b] + 0.4 * older[b]));
        sum += d; if (b < 3) lows += d; if (b > 7) highs += d;
      }
      now.set(out);
      flux[t + s] = sum; low[t + s] = lows; high[t + s] = highs; loud[t + s] = all / (N * N * 0.19);
    }
  }
  return { flux, low, high, loud, looks };
}
/** What stands out of its surroundings, everywhere by as much: quiet places have strokes too. */
function standing(x, half = 50) {
  const n = x.length, sum = new Float64Array(n + 1), sq = new Float64Array(n + 1), out = new Float32Array(n);
  for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + x[i];
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - half), b = Math.min(n, i + half + 1); out[i] = Math.max(0, x[i] - (sum[b] - sum[a]) / (b - a)); }
  for (let i = 0; i < n; i++) sq[i + 1] = sq[i] + out[i] ** 2;
  const all = Math.sqrt(sq[n] / n) || 1, y = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 400), b = Math.min(n, i + 401), s = Math.sqrt((sq[b] - sq[a]) / (b - a)); y[i] = out[i] / (0.8 * s + 0.2 * all + 1e-9); }
  // (A little rounder: nobody is on time to a hundredth.)
  for (let i = 0; i < n; i++) out[i] = 0.25 * (y[i - 1] ?? 0) + 0.5 * y[i] + 0.25 * (y[i + 1] ?? 0);
  return out;
}

// ---- The beat ----

/** Tempos that are tried, a hundredth apart; seconds that are heard at once, and between two such. */
const TEMPOS = Array.from({ length: 131 }, (_, i) => 55 * 1.01 ** i), WIDE = 12, EVERY = 1.5;
/** The looks between two beats at each time, by which tempo is the likeliest there and changes the least. */
function pace(o, turning) {
  const n = o.length, wide = Math.min(n, WIDE * PER), hop = EVERY * PER, many = Math.max(1, Math.ceil((n - wide) / hop) + 1), scores = [], most = Math.ceil((4 * 60 * PER) / TEMPOS[0]) + 2;
  for (let w = 0; w < many; w++) {
    const from = Math.min(n - wide, w * hop), ac = new Float32Array(most);
    for (let lag = 20; lag < most; lag++) { let s = 0; const end = from + wide - lag; for (let i = from; i < end; i++) s += o[i] * o[i + lag]; ac[lag] = end > from ? s / (end - from + 200) : 0; }
    let zero = 1e-9; for (let i = from; i < from + wide; i++) zero += o[i] * o[i]; zero /= wide;
    const read = (x) => { const k = Math.floor(x), t = x - k; return k + 1 < most ? ac[k] + (ac[k + 1] - ac[k]) * t : 0; };
    scores.push(Float32Array.from(TEMPOS, (bpm) => {
      const p = (60 * PER) / bpm, own = (read(p) + 0.7 * read(2 * p) + 1.3 * Math.max(read(3 * p), read(4 * p))) / 3, half = 0.2 * read(p / 2);
      // (Half way between two beats there is a stroke as a rule: a count of three eighths has none there. And a tempo one can nod to is likelier.)
      return ((own + half) / zero) * Math.exp(-0.5 * (Math.log2(bpm / 125) / 1.05) ** 2);
    }));
  }
  // The likeliest way through: from one window to the next it hardly changes, and to twice or half as fast it goes only for a reason.
  const all = TEMPOS.length, back = [], global = Float32Array.from(TEMPOS, (bpm, i) => mean(scores.map((s) => s[i])) + 0.5 * turning(60 / bpm));
  const cost = (d) => (d === 0 ? 0 : d <= 4 ? 0.012 * d : 0.12 + 0.002 * d);
  let best = scores[0].map((x, i) => x + 0.6 * global[i]);
  for (let w = 1; w < many; w++) {
    const now = new Float32Array(all), from = new Uint8Array(all);
    for (let i = 0; i < all; i++) { let top = -Infinity; for (let j = 0; j < all; j++) { const y = best[j] - cost(Math.abs(i - j)); if (y > top) { top = y; from[i] = j; } } now[i] = top + scores[w][i] + 0.6 * global[i]; }
    back.push(from); best = now;
  }
  let i = best.indexOf(Math.max(...best));
  const way = [i];
  for (let w = many - 2; w >= 0; w--) way.unshift((i = back[w][i]));
  const sure = mean(way.map((k, w) => scores[w][k])) / (mean(scores.map((s) => mean(s))) + 1e-9);
  return { at: (t) => { const x = clamp((t - wide / 2) / hop, 0, many - 1), k = Math.min(many - 1, Math.floor(x)), j = Math.min(many - 1, k + 1), a = TEMPOS[way[k]], b = TEMPOS[way[j]]; return (60 * PER) / (Math.abs(Math.log2(a / b)) < 0.1 ? a + (b - a) * (x - k) : a); }, sure };
}
/** How far chords change so many seconds apart, for a beat of that many: a bar is where they do. Of three beats, or of four. */
function turnings({ notes, looks, per }) {
  const half = Math.round(0.4 * per), sums = new Float64Array(12 * (looks + 1)), n = Math.max(0, looks - 2 * half), x = new Float64Array(n);
  for (let t = 0; t < looks; t++) for (let k = 0; k < 12; k++) sums[12 * (t + 1) + k] = sums[12 * t + k] + notes[12 * t + k];
  const some = (a, b) => Array.from({ length: 12 }, (_, k) => sums[12 * b + k] - sums[12 * a + k]);
  for (let t = 0; t < n; t++) x[t] = 1 - alike(some(t, t + half), some(t + half, t + 2 * half));
  const m = mean(x), y = x.map((v) => v - m), zero = mean(y.map((v) => v * v)) || 1, ac = (lag) => { let s = 0; for (let i = 0; i + lag < n; i++) s += y[i] * y[i + lag]; return s / Math.max(1, n) / zero; }, known = new Map(), at = (lag) => { const k = Math.floor(lag), get = (j) => { if (!known.has(j)) known.set(j, ac(j)); return known.get(j); }; return get(k) + (get(k + 1) - get(k)) * (lag - k); };
  return (beat) => Math.max(0, Math.max(at(4 * beat * per) + 0.6 * at(8 * beat * per), at(3 * beat * per) + 0.6 * at(6 * beat * per)));
}
/** The looks the beats are on: strokes as strong as can be had, as evenly apart as the tempo asks (Ellis 2007, with a tempo that moves). */
function beaten(o, period) {
  const n = o.length, score = new Float32Array(n), from = new Int32Array(n).fill(-1);
  for (let t = 0; t < n; t++) {
    const p = period(t);
    let best = 0, k = -1;
    for (let d = Math.round(0.6 * p); d <= Math.round(1.6 * p); d++) { const s = t - d; if (s < 0) break; const y = score[s] - 130 * Math.log(d / p) ** 2; if (y > best) { best = y; k = s; } }
    score[t] = o[t] + best; from[t] = k;
  }
  let t = n - 1, top = -1;
  for (let i = Math.max(0, n - Math.round(1.2 * period(n - 1))); i < n; i++) if (score[i] > top) { top = score[i]; t = i; }
  const out = [];
  for (; t >= 0; t = from[t]) out.unshift(t);
  // (To the very beginning and the very end.)
  while (out[0] - period(out[0]) > -0.4 * period(0)) out.unshift(out[0] - period(out[0]));
  while (out.at(-1) + period(n - 1) < n - 1) out.push(out.at(-1) + period(n - 1));
  return out;
}
/** Each beat where its stroke really begins, to a thousandth; and all of them evened out among their neighbours, for a stroke may be early and the beat is not. */
function exact(looks, sides, frames) {
  const hop = 48, reach = 40, e = new Float64Array(2 * reach + 12), found = looks.map((t) => {
    const mid = Math.round(t * STEP);
    for (let k = 0; k < e.length; k++) { let s = 0; const a = mid + (k - reach - 6) * hop; for (let i = Math.max(1, a); i < Math.min(frames, a + hop); i++) for (const x of sides) { const y = x[i] - 0.9 * x[i - 1]; s += y * y; } e[k] = s / hop; }
    let best = 0, at = 0, total = 0;
    for (let k = 6; k < e.length - 4; k++) {
      const before = (e[k - 1] + e[k - 2] + e[k - 3] + e[k - 4] + e[k - 5]) / 5, after = (e[k] + e[k + 1] + e[k + 2] + e[k + 3]) / 4, d = k - reach - 6, y = Math.max(0, Math.log((after + 30) / (before + 30))) * Math.exp(-0.5 * (d / 18) ** 2);
      total += y; if (y > best) { best = y; at = d; }
    }
    // (The first of its thousandths: where it has risen half the way.)
    return { at: mid + at * hop, sure: best * best / (total / 20 + 0.3) };
  });
  let now = found.map((f) => f.at), weigh = found.map((f) => clamp(f.sure, 0.02, 4));
  for (let turn = 0; turn < 3; turn++) {
    now = found.map((_, i) => {
      let [w, x, y, xx, xy] = [0, 0, 0, 0, 0];
      for (let j = Math.max(0, i - 8); j <= Math.min(found.length - 1, i + 8); j++) { const g = weigh[j] * Math.exp(-0.5 * ((j - i) / 3.2) ** 2), u = j - i, v = found[j].at - looks[i] * STEP; w += g; x += g * u; y += g * v; xx += g * u * u; xy += g * u * v; }
      const d = w * xx - x * x;
      return looks[i] * STEP + (d > 1e-9 ? (y * xx - x * xy) / d : y / w);
    });
    weigh = found.map((f, i) => clamp(f.sure, 0.02, 4) / (1 + ((f.at - now[i]) / 420) ** 2));
  }
  for (let i = 1; i < now.length; i++) if (now[i] < now[i - 1] + 2400) now[i] = now[i - 1] + 2400;
  return bridged(now, weigh);
}
/** Where nothing is struck for a while nobody can hear a beat, but it goes on: from the last that was heard to the next as evenly as it went about there. */
function bridged(beats, weigh) {
  const usual = under(weigh, 0.5), held = weigh.map((_, i) => mean(weigh.slice(Math.max(0, i - 2), i + 3)) > 0.4 * usual), out = [], steps = (a, b) => beats.slice(Math.max(1, a), b).map((x, i) => x - beats[Math.max(1, a) + i - 1]).filter((_, i) => held[Math.max(1, a) + i]);
  for (let i = 0; i < beats.length;) {
    if (held[i]) { out.push(beats[i++]); continue; }
    let j = i; while (j < beats.length && !held[j]) j++;
    const near = steps(i - 24, i).concat(steps(j + 1, j + 25)), p = near.length > 6 ? under(near, 0.5) : 0;
    // (A place of its own, with nothing on one side of it, goes on as it was next to it.)
    if (j - i < 6 || !p) { while (i < j) out.push(beats[i++]); continue; }
    if (i && j < beats.length) { const n = Math.round((beats[j] - out.at(-1)) / p), from = out.at(-1), one = (beats[j] - from) / n; if (n > 1 && Math.abs(one / p - 1) < 0.06) for (let k = 1; k < n; k++) out.push(from + k * one); else for (let k = i; k < j; k++) out.push(beats[k]); }
    else if (i) { const end = beats.at(-1); while (out.at(-1) + p < end + 0.5 * p) out.push(out.at(-1) + p); }
    else { const first = []; for (let x = beats[j] - p; x > -0.4 * p; x -= p) first.unshift(x); out.push(...first); }
    i = j;
  }
  return out;
}

// ---- Notes ----

/** What notes sound at each twentieth of a second: `[twelve of them, twelve of the bass]`, in semitones from C, of a song that is `tuning` semitones sharp. */
function pitches(parts, frames, grain) {
  const down = 4, rate = RATE / down, N = 4096, hop = 600, n = Math.floor(frames / down), x = new Float32Array(n), taps = Float64Array.from({ length: 33 }, (_, i) => { const u = i - 16, y = u ? Math.sin((Math.PI * u) / 4.6) / (Math.PI * u) : 1 / 4.6; return y * (0.54 + 0.46 * Math.cos((Math.PI * u) / 16.5)); });
  for (const [[l, r], much] of parts) for (let i = 0; i < n; i++) { let s = 0; const at = i * down - 16; for (let k = 0; k < 33; k++) { const p = at + k; if (p >= 0 && p < frames) s += taps[k] * (l[p] + r[p]); } x[i] += s * 0.5 * grain * much; }
  const fft = new Fft(N), w = hann(N), looks = Math.max(1, Math.floor(n / hop)), re = new Float64Array(N), im = new Float64Array(N), one = Math.round((60 * N) / rate), last = Math.round((2200 * N) / rate), all = [], astray = [0, 0];
  for (let t = 0; t < looks; t += 2) {
    for (let i = 0; i < N; i++) { const p = t * hop - N / 2 + i, q = p + hop; re[i] = p >= 0 && p < n ? x[p] * w[i] : 0; im[i] = q >= 0 && q < n ? x[q] * w[i] : 0; }
    fft.run(re, im);
    for (let s = 0; s < 2 && t + s < looks; s++) {
      const mag = new Float32Array(last + 2);
      for (let k = Math.max(1, Math.round((36 * N) / rate)); k < last + 2; k++) { const g = N - k; mag[k] = s ? Math.hypot(im[k] + im[g], re[g] - re[k]) / 2 : Math.hypot(re[k] + re[g], im[k] - im[g]) / 2; }
      // Only peaks are notes: `[pitch, how loud]`.
      const peaks = [];
      for (let k = Math.round((38 * N) / rate); k < last; k++) {
        const [a, b, c] = [mag[k - 1], mag[k], mag[k + 1]];
        if (b < a || b <= c || b < 0.02) continue;
        const d = (0.5 * (a - c)) / (a - 2 * b + c || 1), f = ((k + clamp(d, -0.5, 0.5)) * rate) / N, midi = 69 + 12 * Math.log2(f / 440);
        peaks.push([midi, Math.sqrt(b), f]);
        if (k > one * 3) { const off = 2 * Math.PI * (midi - Math.round(midi)); astray[0] += b * Math.cos(off); astray[1] += b * Math.sin(off); }
      }
      all.push(peaks);
    }
  }
  const tuning = Math.hypot(...astray) > 0 ? Math.atan2(astray[1], astray[0]) / (2 * Math.PI) : 0, notes = new Float32Array(12 * looks), bass = new Float32Array(12 * looks);
  all.forEach((peaks, t) => { for (const [midi, much, f] of peaks) { const k = ((Math.round(midi - tuning) % 12) + 12) % 12, near = 1 - Math.min(1, 1.4 * Math.abs(midi - tuning - Math.round(midi - tuning))); if (f > 90) notes[12 * t + k] += much * near * (f > 1000 ? 0.5 : 1); if (f < 190) bass[12 * t + k] += much * near; } });
  return { notes, bass, looks, tuning, per: rate / hop };
}
/** How strongly each step belongs to a key, as listeners say (Krumhansl and Kessler 1982). */
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
export const STEPS = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11] };
const alike = (a, b) => { const [ma, mb] = [mean(a), mean(b)]; let [xy, xx, yy] = [0, 0, 0]; for (let i = 0; i < a.length; i++) { const x = a[i] - ma, y = b[i] - mb; xy += x * y; xx += x * x; yy += y * y; } return xy / Math.sqrt(xx * yy + 1e-12); };
function keyOf(all, bass) {
  let best = { sure: -1 };
  const scores = [];
  for (let tonic = 0; tonic < 12; tonic++) for (const [mode, says] of [["major", MAJOR], ["minor", MINOR]]) {
    const turned = Array.from({ length: 12 }, (_, i) => says[(i - tonic + 12) % 12]), sure = alike(all, turned) + 0.12 * (bass[tonic] / (Math.max(...bass) + 1e-9));
    scores.push(sure); if (sure > best.sure) best = { tonic, mode, sure };
  }
  // (Of a minor key, which steps it really has.)
  if (best.mode === "minor") { const has = (s) => all[(best.tonic + s) % 12]; if (has(9) > 1.35 * has(8) && has(8) < 0.6 * mean(all)) best.mode = "dorian"; else if (has(1) > 1.5 * has(2) && has(2) < 0.6 * mean(all)) best.mode = "phrygian"; }
  const second = scores.sort((a, b) => b - a)[1];
  return { ...best, clear: best.sure - second };
}

/**
 * All of that of a tape (tape.js). `tell` hears how far it is.
 * What comes back has nothing of the song's sound in it: numbers and lists.
 */
export function listened(tape, tell = () => {}) {
  const { a, v, d, grain } = tape, frames = a[0].length;
  const whole = strokes(a, frames, grain); tell(0.25);
  const drums = strokes(d, frames, grain); tell(0.4);
  const voice = strokes(v, frames, grain); tell(0.55);
  // ---- Beats ----
  const heardNotes = pitches([[a, 1], [d, -0.8]], frames, grain), { notes, bass, tuning, per } = heardNotes; tell(0.7);
  const o = standing(whole.flux), p = standing(drums.flux), deep = standing(whole.low), beaters = clamp((db(mean(drums.loud)) - db(mean(whole.loud)) + 18) / 12, 0, 1), both = o.map((x, i) => x + 0.9 * beaters * p[i] + 0.5 * deep[i]);
  const { at: period, sure } = pace(both, turnings(heardNotes));
  let looks = beaten(both, period);
  let beats = exact(looks, [a[0], a[1]], frames);
  const tempo = () => (60 * RATE) / under(beats.slice(1).map((x, i) => x - beats[i]), 0.5);
  // (Whoever nods slowly is met half way, and what is counted twice as fast as anybody walks, too.)
  if (tempo() < 78) beats = beats.flatMap((x, i) => (i + 1 < beats.length ? [x, (x + beats[i + 1]) / 2] : [x]));
  tell(0.8);
  const many = beats.length, look = (x) => clamp(Math.round(x / STEP), 0, whole.looks - 1), around = (x, f, ahead = 5, behind = 3) => { let m = 0; for (let t = look(x) - behind; t <= look(x) + ahead; t++) m = Math.max(m, f[t] ?? 0); return m; };
  const energy = (f, x, y) => { let s = 0, n = 0; for (let t = look(x); t < Math.max(look(x) + 1, look(y)); t++) { s += f[t]; n++; } return s / n; };
  // ---- What notes ----
  const twelve = (f, x, y) => { const out = new Float64Array(12), i = clamp(Math.floor((x / RATE) * per), 0, heardNotes.looks - 1), j = clamp(Math.ceil((y / RATE) * per), i + 1, heardNotes.looks); for (let t = i; t < j; t++) for (let k = 0; k < 12; k++) out[k] += f[12 * t + k]; return out.map((z) => z / (j - i)); };
  const sums = (f) => { const out = new Float64Array(12); for (let i = 0; i < f.length; i++) out[i % 12] += f[i]; return out; }, key = keyOf(sums(notes), sums(bass));
  // ---- Bars ----
  const next = (i) => beats[i + 1] ?? beats[i] + (beats[i] - beats[i - 1]), byBeat = beats.map((x, i) => ({ notes: twelve(notes, x + 1200, next(i)), bass: twelve(bass, x + 1200, next(i)) }));
  const turns = normal(byBeat.map((b, i) => (i ? 1 - alike(b.notes, byBeat[i - 1].notes) + 0.7 * (1 - alike(b.bass, byBeat[i - 1].bass)) : 0))), lows = normal(beats.map((x) => around(x, whole.low))), highs = normal(beats.map((x) => around(x, beaters > 0.3 ? drums.high : whole.high)));
  const weight = turns.map((x, i) => x + 0.8 * lows[i] - 0.3 * highs[i]), phase = (m) => Array.from({ length: m }, (_, k) => { const own = weight.filter((_, i) => i % m === k); return mean(own) * Math.sqrt(own.length); });
  const turnsUp = (f, m) => { let s = 0; for (let i = m; i < f.length; i++) s += f[i] * f[i - m]; return s / Math.max(1, f.length - m); };
  const four = phase(4), three = phase(3), says = (f, m) => Math.max(...f) / Math.sqrt(many) + 0.5 * (turnsUp(weight, m) + turnsUp(weight, 2 * m) + turnsUp(lows, m) + turnsUp(highs, m)) / 2;
  const meter = says(three, 3) > 1.25 * says(four, 4) + 0.06 && many > 24 ? 3 : 4, ones = meter === 3 ? three : four;
  let first = ones.indexOf(Math.max(...ones));
  // (Of two bars' halves that are as good, the snare's is the other.)
  const bars = Math.max(1, Math.floor((many - 1 - first) / meter));
  // ---- Eighths ----
  const eighth = (h) => { const x = h / 2, k = clamp(Math.floor(x), 0, many - 2); return beats[k] + (beats[k + 1] - beats[k]) * (x - k); }, halves = 2 * many;
  const top = under(both, 0.985) || 1, hits = Float32Array.from({ length: halves }, (_, h) => clamp(around(eighth(h), both, 4, 3) / top, 0, 1));
  const said = standing(voice.flux), loudest = under(said, 0.985) || 1, singing = db(under(voice.loud, 0.95)), against = db(mean(voice.loud)) - db(mean(whole.loud)), somebody = clamp((against + 20) / 9, 0, 1);
  const sung = Float32Array.from({ length: halves }, (_, h) => somebody * clamp((db(energy(voice.loud, eighth(h), eighth(h + 1))) - singing + 24) / 16, 0, 1)), words = Float32Array.from({ length: halves }, (_, h) => sung[h] * clamp(around(eighth(h), said, 7, 3) / loudest, 0, 1));
  // ---- Each bar ----
  const full = under(whole.loud, 0.9) || 1e-9, steps = STEPS[key.mode], template = steps.map((_, k) => [0, 2, 4].map((s) => (key.tonic + steps[(k + s) % 7]) % 12));
  const each = Array.from({ length: bars }, (_, b) => {
    const i = first + b * meter, x = beats[i], y = beats[i + meter] ?? frames, n = twelve(notes, x + 1200, y), low = twelve(bass, x, y), sumN = mean(n) * 12 + 1e-9, sumL = mean(low) * 12 + 1e-9;
    const chord = template.map(([r, t, f], k) => (n[r] + 0.8 * n[t] + 0.8 * n[f]) / sumN + (0.9 * low[r] + 0.15 * low[f]) / sumL - (k === 6 ? 0.08 : 0)), best = chord.indexOf(Math.max(...chord));
    const h = 2 * i, own = [...sung.subarray(h, h + 2 * meter)], pattern = Array.from({ length: 2 * meter }, (_, k) => [around(eighth(h + k), whole.low), around(eighth(h + k), whole.high)]).flat();
    return { from: x / RATE, loud: db(energy(whole.loud, x, y) / full), sung: mean(own), words: mean([...words.subarray(h, h + 2 * meter)]), busy: mean([...hits.subarray(h, h + 2 * meter)]), low: db(energy(whole.low, x, y) + 1e-3), chord: best + 1, sure: chord[best] - sorted(chord)[5], notes: [...n], pattern, voiceNotes: null };
  });
  // Who sings is told by his tune; a voice's notes say more of a refrain than what lies under it.
  if (somebody > 0.2) { const own = pitches([[v, 1]], frames, grain); each.forEach((b, k) => { const i = first + k * meter, out = new Float64Array(12), s = Math.floor((beats[i] / RATE) * own.per), e = Math.min(own.looks, Math.ceil(((beats[i + meter] ?? frames) / RATE) * own.per)); for (let t = s; t < e; t++) for (let q = 0; q < 12; q++) out[q] += own.notes[12 * t + q]; b.voiceNotes = [...out]; }); }
  tell(0.97);
  const places = placed(each, meter);
  const gains = loudnesses(tape, beats, first, meter, bars);
  tell(1);
  return {
    seconds: frames / RATE, bpm: tempo(), beats, first, meter, bars, sure, key: { tonic: key.tonic, mode: key.mode, sure: key.sure, clear: key.clear }, tuning, gains, somebody, beaters,
    hits: [...hits], sung: [...sung], words: [...words], each: each.map(({ notes, pattern, voiceNotes, ...b }) => b), places,
  };
}

/** How loud each part is where it is loud (so many of its bars are under that), and the most a part is lifted over all of it, for there may be nothing in it but dust. */
const LOUD = 0.8, AIM = 0.165, LIFT = 3.6;
/** By how much each part of the tape is to be made louder, so that every song comes as loud as every other. */
function loudnesses(tape, beats, first, meter, bars) {
  const out = {};
  for (const [name, sides] of Object.entries(PARTS)) {
    const all = Array.from({ length: bars }, (_, b) => {
      const from = Math.round(beats[first + b * meter]), to = Math.min(tape.a[0].length, Math.round(beats[first + (b + 1) * meter] ?? Infinity));
      let s = 0, n = 0;
      for (let i = from; i < to; i += 5) for (const side of [0, 1]) { let x = 0; for (const [which, much] of sides) x += much * tape[which][side][i]; s += x * x; n++; }
      return Math.sqrt(s / Math.max(1, n)) * tape.grain;
    });
    out[name] = Math.min(name === "all" ? 40 : LIFT * out.all, AIM / Math.max(1e-6, under(all, LOUD)));
  }
  return out;
}

// ---- What there is in it ----

/** How alike two runs of bars are. */
function same(each, a, b, n, meter) {
  let s = 0;
  for (let i = 0; i < n; i++) { const [x, y] = [each[a + i], each[b + i]]; if (!x || !y) return 0; const tune = x.voiceNotes && y.voiceNotes && x.sung > 0.2 && y.sung > 0.2 ? alike(x.voiceNotes, y.voiceNotes) : null, under_ = alike(x.notes, y.notes), beat = alike(x.pattern, y.pattern); s += tune === null ? 0.65 * under_ + 0.35 * beat : 0.45 * tune + 0.35 * under_ + 0.2 * beat; }
  return s / n;
}
/** Places worth going to, each `{ bar, bars }` (the first bar is 1): the `hook`, where else that comes (`again`), a `verse`, the `quiet`, the `solo` where nobody sings, the `other` that is least like the hook, the `loud`, the `start` and the `end`. */
function placed(each, meter) {
  const many = each.length, n = many >= 24 ? 8 : many >= 8 ? 4 : Math.max(1, many >> 1), wide = 4;
  const level = (b, n) => mean(each.slice(b, b + n).map((x) => x.loud)), voice = (b, n) => mean(each.slice(b, b + n).map((x) => x.sung)), sounds = each.map((x) => x.loud > -34);
  const plain = each.map((x) => x.loud > -19), begin = Math.max(0, plain.indexOf(true)), over = Math.max(begin + 1, plain.lastIndexOf(true) + 1);
  const from = Math.max(0, sounds.indexOf(true)), to = Math.max(from + 1, sounds.lastIndexOf(true) + 1), all = [];
  for (let b = from; b + n <= to || b === from; b++) all.push(b);
  if (many < 4) { const it = { bar: from + 1, bars: Math.max(1, to - from) }; return { hook: { ...it, times: 1, again: [] }, verse: it, quiet: it, solo: it, other: it, loud: it, start: it, end: it }; }
  const like = all.map((a) => all.map((b) => (Math.abs(a - b) < n ? null : same(each, a, b, n, meter))));
  const known = under(like.flat().filter((x) => x !== null), 0.9) || 1;
  const comes = all.map((_, i) => { const out = []; for (const [j, x] of like[i].entries()) if (x !== null && x >= Math.max(0.55, 0.92 * known)) { const last = out.at(-1); if (last !== undefined && j - last[0] < n) { if (x > last[1]) out[out.length - 1] = [j, x]; } else out.push([j, x]); } return out; });
  const loud = normal(all.map((b) => level(b, n))), sung = normal(all.map((b) => voice(b, n))), often = normal(all.map((_, i) => Math.min(4, comes[i].length) + comes[i].slice(0, 3).reduce((s, [, x]) => s + x, 0)));
  // (A refrain is stepped up to: it is louder, or fuller, than the bar before it; and it begins with a word.)
  const steps = normal(all.map((b) => (b ? clamp(level(b, 2) - level(Math.max(0, b - 2), Math.min(2, b)), -6, 8) : 0))), fours = all.map((b) => ((b - from) % 4 === 0 ? 0.35 : (b - from) % 2 === 0 ? 0.1 : 0)), begins = all.map((b) => 0.5 * ((each[b]?.words ?? 0) - 0.1));
  const score = all.map((b, i) => 0.9 * loud[i] + 0.8 * sung[i] + 0.9 * often[i] + 0.45 * steps[i] + fours[i] + begins[i] - (b < 4 ? 0.3 : 0)), pick = (f, ok = () => true) => { let best = -1; for (let i = 0; i < all.length; i++) if (ok(all[i], i) && (best < 0 || f(i) > f(best))) best = i; return best < 0 ? null : best; };
  const h = pick((i) => score[i]), hook = all[h], apart = (b) => Math.abs(b - hook) >= n;
  const it = (i) => ({ bar: (i === null ? hook : all[i]) + 1, bars: n });
  const verse = pick((i) => 0.8 * sung[i] - 1.5 * (like[h][i] ?? 1) - 0.25 * Math.abs(loud[i]) + fours[i], (b) => apart(b) && level(b, n) > -20), other = pick((i) => -2 * (like[h][i] ?? 1) + 0.3 * loud[i] + fours[i], (b, i) => apart(b) && i !== verse && level(b, n) > -18), solo = pick((i) => loud[i] - 1.6 * sung[i] + fours[i], (b) => apart(b));
  // What is quiet is shorter; but silence is not what is meant.
  let quiet = from, least = Infinity;
  for (let b = from; b + wide <= to; b++) { const x = level(b, wide), y = x + 0.15 * (b % 4 ? 3 : 0) + (x < -19 ? 30 : 0) + (Math.abs(b - hook) < 4 ? 6 : 0); if (y < least) { least = y; quiet = b; } }
  const high = pick((i) => loud[i] + 0.5 * mean(each.slice(all[i], all[i] + n).map((x) => x.busy)) * 4, (b, i) => apart(b) && i !== verse);
  return { hook: { ...it(h), times: comes[h].length + 1, again: comes[h].map(([j]) => all[j] + 1) }, verse: it(verse ?? h), other: it(other ?? verse ?? h), solo: it(solo ?? h), loud: it(high ?? h), quiet: { bar: quiet + 1, bars: wide }, start: { bar: begin + 1, bars: Math.min(8, to - begin) }, end: { bar: Math.max(begin, over - 4) + 1, bars: 4 } };
}
