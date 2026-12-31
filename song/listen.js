// What a song is: where its beats are, though they drift, how many make a bar and which is the first, its key, the notes its bass stands on, when somebody
// sings, and which of its phrases is its hook. All else here is built on that, so what is not sure is said to be not sure.

import { Fft, hann } from "./fft.js";
import { RATE } from "./file.js";
import { Biquad } from "../sound/dsp.js";

/** Samples between two looks at what is struck, and looks a second. */
const HOP = 240, LOOKS = RATE / HOP;
/** Looks by which a stroke is seen before it is there: a window is loud as soon as its edge is over it. (Measured with songs whose beats are known.) */
const EARLY = 1;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const mean = (x) => { let s = 0; for (const v of x) s += v; return x.length ? s / x.length : 0; };
export const middle = (x) => { const y = Float64Array.from(x).sort(); return y.length ? y[y.length >> 1] : 0; };
export const share = (x, part) => { const y = Float64Array.from(x).sort(); return y.length ? y[Math.min(y.length - 1, Math.floor(part * y.length))] : 0; };
/** As many of its own spreads from its mean as each is. */
const standard = (x) => { const m = mean(x); let v = 0; for (const y of x) v += (y - m) ** 2; const s = Math.sqrt(v / (x.length || 1)) || 1; return Float64Array.from(x, (y) => (y - m) / s); };
export const mono = ({ l, r }) => { const x = new Float32Array(l.length); for (let i = 0; i < x.length; i++) x[i] = 0.5 * (l[i] + r[i]); return x; };

// ---- What is struck ----

const BANDS = [30, 90, 150, 250, 400, 600, 900, 1300, 1900, 2700, 3900, 5500, 8000, 11500, 16000];
/** How much each of some bands rises, look by look: `all`, `low` (a kick, a bass that begins), `crack` (a snare). A look is at `HOP` times its number. */
function struck(x) {
  const N = 1024, fft = new Fft(N), w = hann(N), re = new Float64Array(N), im = new Float64Array(N), n = Math.ceil(x.length / HOP) + 1, many = BANDS.length - 1;
  const bins = BANDS.map((f) => Math.max(1, Math.round((f * N) / RATE)));
  for (let b = 1; b < bins.length; b++) bins[b] = Math.max(bins[b], bins[b - 1] + 1);
  const rows = Array.from({ length: many }, () => new Float32Array(n + 1));
  for (let t = 0; t < n; t += 2) {
    // (Two looks in one transform.)
    for (let i = 0; i < N; i++) { const k = t * HOP - N / 2 + i; re[i] = (x[k] ?? 0) * w[i]; im[i] = (x[k + HOP] ?? 0) * w[i]; }
    fft.run(re, im);
    for (let b = 0; b < many; b++) {
      let [p, q] = [0, 0];
      for (let i = bins[b]; i < bins[b + 1]; i++) { const j = N - i, ar = re[i] + re[j], ai = im[i] - im[j], br = im[i] + im[j], bi = re[j] - re[i]; p += ar * ar + ai * ai; q += br * br + bi * bi; }
      const wide = bins[b + 1] - bins[b];
      rows[b][t] = Math.sqrt(p / wide); rows[b][t + 1] = Math.sqrt(q / wide);
    }
  }
  const all = new Float32Array(n), low = new Float32Array(n), crack = new Float32Array(n), body = new Float32Array(n), edge = new Float32Array(n);
  for (let b = 0; b < many; b++) {
    // (Anything that begins is something; but a kick is known by being loud, for that against what is loud there.)
    const row = rows[b], usual = share(row, 0.95) || 1, any = row.map((v) => Math.log1p(20 * v)), firm = row.map((v) => Math.log1p((4 * v) / usual)), to = b < 2 ? low : b < 5 ? body : b > 6 && b < 11 ? edge : null;
    for (let t = 2; t < n; t++) { const up = any[t] - any[t - 2]; if (up > 0) all[t - 1] += up; if (to) to[t - 1] += Math.max(0, firm[t] - firm[t - 2]); }
  }
  // A snare has a body and an edge at once: a hat has only the one, and a note only the other.
  const near = (x, t) => Math.max(x[t - 1] ?? 0, x[t], x[t + 1] ?? 0); for (let t = 0; t < n; t++) crack[t] = Math.sqrt(near(body, t) * near(edge, t));
  return { all, low, crack };
}
/** Over what is usual about it, and as many spreads as it is. */
function standing(x) {
  const n = x.length, wide = Math.round(0.8 * LOOKS), out = new Float64Array(n);
  let sum = 0, [a, b] = [0, 0], v = 0;
  for (let t = 0; t < n; t++) { while (b < Math.min(n, t + wide)) sum += x[b++]; while (a < t - wide) sum -= x[a++]; out[t] = Math.max(0, x[t] - sum / (b - a)); v += out[t] ** 2; }
  const s = Math.sqrt(v / n) || 1;
  for (let t = 0; t < n; t++) out[t] /= s;
  return out;
}

// ---- Its beat ----

const [SLOWEST, FASTEST] = [62, 190];
/** The looks between two beats, window by window (2 s each), as a path that seldom jumps. */
function paces(env) {
  const long = Math.min(env.length, Math.round(11 * LOOKS)), hop = 2 * LOOKS, windows = Math.max(1, Math.floor((env.length - long) / hop) + 1);
  const all = []; for (let p = (60 * LOOKS) / FASTEST; p <= (60 * LOOKS) / SLOWEST; p *= 1.01) all.push(p);
  const most = Math.ceil(4 * all.at(-1)) + 2, ac = new Float64Array(most + 1), best = [], from = [];
  // (Between 90 and 160 everybody taps his foot.)
  const usual = all.map((p) => Math.exp(-0.5 * (Math.log2((60 * LOOKS) / p / 122) / 0.55) ** 2));
  let past = null;
  const loud = Array.from({ length: windows }, (_, w) => { let s = 0; for (let t = w * hop; t < Math.min(env.length, w * hop + long); t++) s += env[t] * env[t]; return s; }), typical = middle(loud) || 1;
  for (let w = 0; w < windows; w++) {
    const a = w * hop, b = Math.min(env.length, a + long);
    for (let lag = 0; lag <= most; lag++) { let s = 0; for (let t = a; t + lag < b; t++) s += env[t] * env[t + lag]; ac[lag] = b - a > lag ? s / (b - a - lag * 0.7) : 0; }
    const at = (x) => { const k = x | 0; return k + 1 > most ? 0 : ac[k] + (ac[k + 1] - ac[k]) * (x - k); }, wide = (x) => Math.max(at(x), at(x - 1), at(x + 1));
    const now = all.map((p, i) => ((wide(p) + 0.8 * wide(2 * p) + 0.6 * wide(4 * p) + 0.3 * wide(3 * p) + 0.3 * wide(p / 2)) / (3 * (ac[0] || 1))) * 5 * (0.35 + 0.65 * usual[i])), says = Math.min(1, loud[w] / typical);
    // (Where little is struck there is little to go by, and the pace of before is kept.)
    if (past) {
      const went = new Int32Array(all.length), sum = now.map((x, i) => { let [top, k] = [-Infinity, 0]; for (let j = 0; j < all.length; j++) { const y = past[j] - Math.min(2.6, 0.2 * Math.abs(i - j)); if (y > top) { top = y; k = j; } } went[i] = k; return x * says + top; });
      from.push(went); past = sum;
    } else past = now;
    best.push(now);
  }
  let i = past.indexOf(Math.max(...past));
  const path = [i]; for (let w = windows - 1; w > 0; w--) path.unshift((i = from[w - 1][i]));
  // How much of what is struck comes again after a beat: how sure that is.
  const sure = mean(path.map((k, w) => best[w][k] / (5 * (0.35 + 0.65 * usual[k]))));
  return { at: (t) => { const x = clamp((t - long / 2) / hop, 0, windows - 1), k = Math.min(windows - 1, x | 0), m = Math.min(windows - 1, k + 1); return all[path[k]] + (all[path[m]] - all[path[k]]) * (x - k); }, sure };
}
/** The beats, as looks: each where something is struck and about a beat from the last (Ellis 2007). */
function beatsOf(env, pace) {
  const n = env.length, sum = new Float64Array(n), from = new Int32Array(n).fill(-1);
  for (let t = 0; t < n; t++) {
    const p = pace(t), a = Math.round(t - 1.9 * p), b = Math.round(t - 0.55 * p);
    let [top, k] = [0, -1];
    for (let u = Math.max(0, a); u <= b; u++) { const d = Math.log((t - u) / p), y = sum[u] - 260 * d * d; if (y > top || k < 0) { top = y; k = u; } }
    sum[t] = env[t] + (k < 0 ? 0 : Math.max(top, 0)); from[t] = k;
  }
  let t = n - 1; for (let u = Math.max(0, Math.floor(n - pace(n - 1))); u < n; u++) if (sum[u] > sum[t]) t = u;
  const out = []; for (; t >= 0; t = from[t]) out.unshift(t);
  return out;
}
/** One pace from end to end, if the song has one: that of all near `beats` which meets most of what is struck; or nothing, if it meets much less than they do. */
function steady(beats, env) {
  const n = beats.length; if (n < 16) return null;
  const usual = middle(beats.slice(1).map((t, i) => t - beats[i])), near = (t) => { const k = Math.round(t); return Math.max(env[k] ?? 0, 0.8 * (env[k - 1] ?? 0), 0.8 * (env[k + 1] ?? 0)); }, end = env.length, fine = usual / end;
  let [best, p0, a0] = [-1, usual, beats[0]];
  // (So fine that from one pace to the next the last beat moves by less than a look.)
  for (let p = usual * 0.988; p <= usual * 1.012; p += 0.8 * fine) for (let a = 0; a < p; a += 1.5) { let s = 0; for (let t = a; t < end; t += p) s += Math.min(5, near(t)); if (s > best) { best = s; p0 = p; a0 = a; } }
  const got = beats.reduce((s, t) => s + Math.min(5, near(t)), 0);
  return best > 0.55 * got ? Array.from({ length: Math.floor((end - 1 - a0) / p0) + 1 }, (_, i) => {
    // (Each goes to the stroke it is nearest to, so that a line through them is as exact as they are.)
    let k = Math.round(a0 + i * p0); const at = k; for (let d = -3; d <= 3; d++) if ((env[at + d] ?? 0) > 1.2 * (env[k] ?? 0)) k = at + d;
    return Math.max(0, Math.min(end - 1, k));
  }) : null;
}
/** Each beat where a straight line through those about it says: nobody strikes to the millisecond, and a slip of the ear would be a limp in the remix. */
function evened(beats, env, all = false) {
  const n = beats.length, fine = beats.map((t) => { const a = env[t - 1] ?? 0, b = env[t], c = env[t + 1] ?? 0, d = a - 2 * b + c; return b > a && b >= c && d < 0 ? t + (0.5 * (a - c)) / d : t; }), much = beats.map((t) => 0.15 + Math.min(4, env[t]));
  const line = (a, b, at) => {
    let own = fine.slice(a, b).map((_, i) => much[a + i]), m = 0, c = 0;
    for (let turn = 0; turn < 4; turn++) {
      let [s, x, y, xx, xy] = [0, 0, 0, 0, 0];
      for (let i = a; i < b; i++) { const w = own[i - a], u = i - at; s += w; x += w * u; y += w * fine[i]; xx += w * u * u; xy += w * u * fine[i]; }
      m = (s * xy - x * y) / (s * xx - x * x || 1); c = (y - m * x) / s;
      own = own.map((_, i) => { const off = Math.abs(fine[a + i] - c - m * (a + i - at)); return much[a + i] / (1 + (off / 2) ** 2); });
    }
    return [c, m];
  };
  if (n < 6) return fine;
  const [c, m] = line(0, n, 0), off = fine.map((x, i) => Math.abs(x - c - m * i));
  // (A machine's song is one line from end to end.)
  if (all || share(off, 0.9) < 3.2) return fine.map((_, i) => c + m * i);
  return fine.map((_, i) => { const a = clamp(i - 7, 0, Math.max(0, n - 15)); return line(a, Math.min(n, a + 15), i)[0]; });
}

// ---- Its notes ----

/** Of each look at the notes: the peaks of its spectrum as [note, how loud], a look every `STEP` samples. */
const STEP = 4096;
function notes(x) {
  // (A quarter of the rate is plenty for what has a pitch.)
  const cuts = [new Biquad(RATE, "low", 4600, 0.54), new Biquad(RATE, "low", 4600, 1.3)], y = new Float32Array(Math.ceil(x.length / 4));
  for (let i = 0; i < x.length; i++) { const v = cuts[1].run(cuts[0].run(x[i])); if (!(i & 3)) y[i >> 2] = v; }
  const N = 4096, rate = RATE / 4, fft = new Fft(N), w = hann(N), re = new Float64Array(N), im = new Float64Array(N), n = Math.ceil(x.length / STEP), looks = [], m = new Float64Array(N / 2);
  let [c, s] = [0, 0];
  for (let t = 0; t < n; t++) {
    for (let i = 0; i < N; i++) { re[i] = (y[(t * STEP) / 4 - N / 2 + i + STEP / 8] ?? 0) * w[i]; im[i] = 0; }
    fft.run(re, im);
    for (let i = 0; i < N / 2; i++) m[i] = Math.sqrt(re[i] ** 2 + im[i] ** 2);
    const peaks = [], end = (3500 * N) / rate;
    for (let i = 11; i < end; i++) if (m[i] > m[i - 1] && m[i] >= m[i + 1] && m[i] > 0.3) {
      const a = Math.log(m[i - 1] + 1e-9), b = Math.log(m[i]), d = Math.log(m[i + 1] + 1e-9), at = i + (0.5 * (a - d)) / (a - 2 * b + d || -1), note = 69 + 12 * Math.log2((at * rate) / N / 440);
      peaks.push([note, m[i]]);
      if (note > 50 && note < 96) { c += Math.sqrt(m[i]) * Math.cos(2 * Math.PI * note); s += Math.sqrt(m[i]) * Math.sin(2 * Math.PI * note); }
    }
    looks.push(peaks);
  }
  return { looks, tuning: Math.atan2(s, c) / (2 * Math.PI) };
}
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
export const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
const NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
export const like = (a, b) => { let [xy, xx, yy] = [0, 0, 0]; for (let i = 0; i < a.length; i++) { xy += a[i] * b[i]; xx += a[i] ** 2; yy += b[i] ** 2; } return xx && yy ? xy / Math.sqrt(xx * yy) : 0; };
function keyOf(chroma) {
  const x = standard(chroma), all = [];
  for (const [mode, shape] of [["major", MAJOR], ["minor", MINOR]]) { const y = standard(shape); for (let k = 0; k < 12; k++) all.push({ tonic: k, mode, fits: like(x, y.map((_, i) => y[(i - k + 12) % 12])) }); }
  all.sort((a, b) => b.fits - a.fits);
  return { ...all[0], sure: all[0].fits - all[1].fits, name: `${NAMES[all[0].tonic]} ${all[0].mode}` };
}

// ---- Who sings ----

/** How loud something is, a look every `HOP`: what lies over `under` Hz of it. */
export function loudness(x, under = 0, from = 0, to = x.length) {
  const cut = under ? new Biquad(RATE, "high", under, 0.7) : null, out = new Float32Array(Math.ceil((to - from) / HOP));
  for (let i = from, k = 0; i < to; i++) { const y = cut ? cut.run(x[i]) : x[i]; out[(k = ((i - from) / HOP) | 0)] += y * y; }
  for (let t = 0; t < out.length; t++) out[t] = Math.sqrt(out[t] / HOP);
  return out;
}
/** Where syllables begin, in samples: it is suddenly louder than it has been, by much. */
function syllables(loud, floor) {
  const out = [], n = loud.length;
  let last = -1e9;
  for (let t = 4; t < n - 6; t++) {
    const now = (loud[t] + loud[t + 1] + loud[t + 2] + loud[t + 3]) / 4, was = (loud[t - 1] + loud[t - 2] + loud[t - 3] + loud[t - 4]) / 4;
    if (now > floor && now > 1.9 * was && t - last > 0.11 * LOOKS) { let k = t; while (k > t - 4 && loud[k] > 1.3 * loud[k - 1]) k--; out.push(k * HOP); last = t; }
  }
  return out;
}

/** How loud something is in an eighth of a song. */
function inEighth({ beats, first }, loud, e) {
  const b = first + (e >> 1), t0 = beats[b], t1 = beats[b + 1], a = t0 + (e & 1 ? 0.5 * (t1 - t0) : 0), s = loud.subarray(Math.max(0, Math.round(a / HOP)), Math.max(1, Math.round((a + 0.5 * (t1 - t0)) / HOP)));
  let y = 0; for (const v of s) y += v * v;
  return Math.sqrt(y / (s.length || 1));
}
/** Whether somebody sings, how loud in each eighth, and where his syllables begin. Where nobody has told him from the band (`told`) the band is asked, and half believed. */
function sungIn(frame, x, told, usual) {
  const loud = loudness(x, 160), loudVoice = share(loud, 0.93) || 1e-6, sings = told && loudVoice > 0.09 * usual, eighths = 2 * frame.bars * frame.meter;
  return { sings, loudVoice, voiced: Float32Array.from({ length: eighths }, (_, e) => (told && !sings ? 0 : (told ? 1 : 0.7) * Math.min(1.4, inEighth(frame, loud, e) / loudVoice))), starts: syllables(loud, 0.18 * loudVoice) };
}
/** The same song once its voice has been told from the band: all that was built on its beats and its phrases still stands. */
export const singing = (heard, voice) => ({ ...heard, ...sungIn(heard, mono(voice), true, heard.loud), told: true });

// ---- All of it ----

/**
 * Hears a song. `parts` are its voice and its drums, if anybody could tell them. `tell(0..1)` hears how far it is. Gives, among others:
 * `beats` (samples), `meter`, `first` (the beat that is a one), `bars` (how many whole ones), `bpm`, `sure`, `key`, `tuning`, `roots` (a note of twelve for each half of a bar),
 * `voiced` and `level` (how loud voice and song are in each eighth, against what is loud in them), `starts` (samples where syllables begin), and `phrases` of four bars.
 */
export function listen(song, parts = null, tell = () => {}) {
  const x = mono(song), beaten = parts?.drums ? mono(parts.drums) : null, voice = parts?.voice ? mono(parts.voice) : null, frames = x.length;
  const whole = struck(x); tell(0.25);
  const loudX = loudness(x), usual = share(loudX, 0.9) || 1e-4;
  let beat = null;
  if (beaten) { const loud = loudness(beaten); if (share(loud, 0.9) > 0.06 * usual) beat = struck(beaten); }
  const env = standing(whole.all), low = standing(beat ? beat.low : whole.low), crack = standing(beat ? beat.crack : whole.crack);
  const lows = standing(whole.low), ears = env.map((e, t) => e + 0.7 * lows[t]);
  if (beat) { const b = standing(beat.all); for (let t = 0; t < ears.length; t++) ears[t] = 0.5 * ears[t] + b[t]; }
  tell(0.4);
  const pace = paces(ears);
  const struckAt = beatsOf(ears, pace.at), onePace = steady(struckAt, ears);
  let found = evened(onePace ?? struckAt, ears, !!onePace);
  if (found.length < 2) { const p = pace.at(0); found = [0, 1, 2, 3, 4].map((k) => k * p); }
  // (Who plays between the beats all the time is taken for the beat; but a kick knows.)
  const near = (e, t) => { let y = 0; for (let k = Math.round(t) - 2; k <= Math.round(t) + 2; k++) y = Math.max(y, e[k] ?? 0); return y; };
  const on = (e, off) => mean(found.slice(0, -1).map((t, i) => near(e, t + off * (found[i + 1] - t)))), turn = (off) => Math.max(...[0, 1, 2, 3].map((p) => mean(found.slice(0, -1).map((t, i) => (i % 4 === p ? near(ears, t + off * (found[i + 1] - t)) + near(low, t + off * (found[i + 1] - t)) : -1)).filter((v) => v >= 0))));
  // (And of all places in a bar the one has most in it.)
  const firm = (off) => on(low, off) * 0.8 + on(ears, off) * 0.5 + on(crack, off) * 1.3 + 0.8 * turn(off);
  // (Where the drums could be meant either way, the chords say: they change on a beat.)
  const pure = parts?.drums ? x.map((v, i) => v - beaten[i]) : x, { looks, tuning } = notes(pure), sums = (from, to) => { const s = new Float64Array(12); for (let t = Math.max(0, Math.round(from)); t < Math.min(looks.length, Math.round(to)); t++) for (const [note, m] of looks[t]) if (note > 45) s[((Math.round(note - tuning) % 12) + 12) % 12] += Math.sqrt(m); return s; };
  const changes = (off) => Math.max(...[0, 1, 2, 3].map((p) => { let [s, n] = [0, 0]; for (let i = p; i < found.length - 1; i += 4) { const long = ((found[i + 1] - found[i]) * HOP) / STEP, at = (found[i] * HOP) / STEP + off * long; s += 1 - like(sums(at - long, at), sums(at, at + long)); n++; } return n ? s / n : 0; }));
  const either = firm(0.5) / (firm(0) || 1), slips = either > 1.15 || (either > 0.87 && changes(0.5) > 1.05 * changes(0));
  if (slips) found = found.slice(0, -1).map((t, i) => 0.5 * (t + found[i + 1]));
  // To both ends of the song, and past them.
  const [a, b] = [found[1] - found[0], found.at(-1) - found.at(-2)];
  while (found[0] > 0.6 * a) found.unshift(found[0] - a);
  while (found.at(-1) * HOP < frames - 0.3 * b * HOP || found.length < 9) found.push(found.at(-1) + b);
  const beats = Float64Array.from(found, (t) => (t + EARLY) * HOP), many = beats.length - 1;
  tell(0.6);

  // ---- What it is like in each beat ----
  const chroma = Array.from({ length: many }, () => new Float64Array(12)), deep = Array.from({ length: many }, () => new Float64Array(12)), total = new Float64Array(12);
  for (let i = 0; i < many; i++) {
    for (let t = Math.max(0, Math.round(beats[i] / STEP)); t < Math.max(Math.round(beats[i + 1] / STEP), Math.round(beats[i] / STEP) + 1) && t < looks.length; t++) for (const [note, m] of looks[t]) {
      const p = (((Math.round(note - tuning) % 12) + 12) % 12);
      if (note > 45) chroma[i][p] += Math.sqrt(m) * (note > 84 ? 0.4 : 1);
      if (note > 25 && note < 56) deep[i][p] += m * (note < 46 ? 1 : 0.5);
    }
    for (let p = 0; p < 12; p++) total[p] += chroma[i][p] / (1 + mean(chroma[i])) + 0.5 * (deep[i][p] / (1e-6 + mean(deep[i])) > 3);
  }
  const key = keyOf(total);
  tell(0.75);

  // ---- How many make a bar, and which is the one ----
  const kick = standard(beats.subarray(0, many).map((t) => near(low, t / HOP))), snare = standard(beats.subarray(0, many).map((t) => near(crack, t / HOP)));
  const pairs = (k, from) => { const s = new Float64Array(12); for (let i = Math.max(0, from); i < Math.min(many, from + 2); i++) for (let p = 0; p < 12; p++) s[p] += k[i][p]; return s; };
  const turns = standard(chroma.map((_, i) => (i ? 1 - like(pairs(chroma, i - 2), pairs(chroma, i)) : 0))), bassTurns = standard(deep.map((_, i) => (i ? 1 - like(pairs(deep, i - 1), deep[i]) : 0)));
  const level = beats.subarray(0, many).map((t, i) => { const s = loudX.subarray(Math.max(0, Math.round(t / HOP)), Math.max(1, Math.round(beats[i + 1] / HOP))); return Math.sqrt(mean(s.map((v) => v * v))); });
  const again = (lag) => { let s = 0, n = 0; for (let i = lag; i < many; i++) { s += like(chroma[i], chroma[i - lag]) + 0.12 * (kick[i] * kick[i - lag] + snare[i] * snare[i - lag]); n++; } return n ? s / n : 0; };
  const three = again(3) + again(6) + again(9), four = again(4) + again(8) + 0.5 * (again(2) + again(16));
  const meter = many > 24 && three > four + 0.1 ? 3 : 4;
  // (The snare is on the second and fourth, or, where it goes half as fast, on the third.)
  const one = (phase) => { let [s, back, half, n] = [0, 0, 0, 0]; for (let i = phase; i < many; i += meter) { s += turns[i] + 0.7 * bassTurns[i] + 0.7 * kick[i]; back += 0.4 * ((snare[i + 1] ?? 0) + (snare[i + 3] ?? 0)) - 0.6 * snare[i] + 0.2 * (kick[i + 2] ?? 0); half += 0.8 * (snare[i + 2] ?? 0) - 0.8 * snare[i]; n++; } return n ? (s + (meter === 4 ? Math.max(back, half) : 0)) / n : -Infinity; };
  const phases = Array.from({ length: meter }, (_, p) => one(p)), first = phases.indexOf(Math.max(...phases)), bars = Math.max(1, Math.floor((many - first) / meter));
  const ranked = [...phases].sort((p, q) => q - p);

  // ---- The notes its bass stands on ----
  const triad = SCALES[key.mode], inKey = (p) => triad.includes((((p - key.tonic) % 12) + 12) % 12), halves = meter === 4 ? 2 : 1, roots = [];
  for (let h = 0; h < bars * halves; h++) {
    const from = first + (h * meter) / halves, to = Math.min(many, from + meter / halves), d = new Float64Array(12), c = new Float64Array(12);
    for (let i = from; i < to; i++) for (let p = 0; p < 12; p++) { d[p] += deep[i][p]; c[p] += chroma[i][p]; }
    const [dm, cm] = [Math.max(...d) || 1, Math.max(...c) || 1], fits = Array.from({ length: 12 }, (_, p) => d[p] / dm + 0.35 * (c[p] / cm + 0.7 * c[(p + 7) % 12] / cm + 0.5 * Math.max(c[(p + 3) % 12], c[(p + 4) % 12]) / cm) + (inKey(p) ? 0.25 : 0) + (roots[h - 1] === p ? 0.12 : 0));
    roots.push(fits.indexOf(Math.max(...fits)));
  }

  // ---- Who sings, and when ----
  const frame = { beats, first, bars, meter }, singer = sungIn(frame, voice ?? x, !!voice, usual), { sings, voiced } = singer;
  const loudEighth = Float32Array.from({ length: 2 * bars * meter }, (_, e) => inEighth(frame, loudX, e) / usual);
  tell(0.88);

  // ---- Its phrases ----
  const barLevel = Array.from({ length: bars }, (_, b) => Math.sqrt(mean(Array.from(level.subarray(first + b * meter, first + (b + 1) * meter), (v) => v * v))) / usual);
  const looksOf = Array.from({ length: bars }, (_, b) => { const f = []; for (let i = 0; i < meter; i++) { const c = chroma[first + b * meter + i], m = Math.sqrt(c.reduce((s, v) => s + v * v, 0)) || 1; for (const v of c) f.push(v / m); } for (let e = 0; e < 2 * meter; e++) f.push(0.35 * Math.min(2, voiced[2 * meter * b + e]), 0.25 * Math.min(2, loudEighth[2 * meter * b + e])); return f; });
  const novel = Array.from({ length: bars }, (_, b) => (b ? 1 - like(looksOf[b], looksOf[b - 1]) + 0.8 * Math.abs(barLevel[b] - barLevel[b - 1]) + (b > 1 ? Math.abs(barLevel[b] - barLevel[b - 2]) * 0.4 : 0) : 0.3));
  const long = bars >= 8 ? 4 : bars >= 4 ? 2 : 1, begins = Array.from({ length: long }, (_, p) => mean(novel.filter((_, b) => b % long === p))), lead0 = begins.indexOf(Math.max(...begins));
  const phrases = [];
  for (let b = lead0; b + long <= bars; b += long) phrases.push({ bar: b, bars: long });
  if (!phrases.length) phrases.push({ bar: 0, bars: long });
  const alike = (p, q) => mean(Array.from({ length: long }, (_, i) => like(looksOf[p.bar + i], looksOf[q.bar + i])));
  const between = phrases.map((p) => phrases.map((q) => (p === q ? 0 : alike(p, q)))), typical = middle(between.flat().filter(Boolean));
  phrases.forEach((p, i) => {
    p.level = mean(barLevel.slice(p.bar, p.bar + long)); p.voice = mean(voiced.subarray(2 * meter * p.bar, 2 * meter * (p.bar + long)).map((v) => Math.min(1, v)));
    const best = [...between[i]].sort((u, v) => v - u).slice(0, 3); p.again = mean(best) - typical; p.like = between[i];
  });
  const z = (f) => standard(phrases.map(f)), [zl, za, zv] = [z((p) => p.level), z((p) => p.again), z((p) => p.voice)];
  // (A hook is loud, comes again and is sung; and it is seldom the first thing or the last.)
  phrases.forEach((p, i) => { p.hook = zl[i] + 0.8 * za[i] + (sings ? 0.9 : 0.3) * zv[i] - (i === 0 || i === phrases.length - 1 ? 0.5 : 0) - (p.level < 0.12 ? 9 : 0); });
  const by = (f) => phrases.map((_, i) => i).sort((p, q) => f(phrases[q]) - f(phrases[p]) || p - q), top = by((p) => p.hook)[0], good = phrases.map((_, i) => i).filter((i) => phrases[i].level > 0.12);
  const heardAt = (all) => (all.length ? all : [top]);
  const hooks = heardAt([top, ...by((p) => p.hook).filter((i) => i !== top && (between[top][i] > typical + 0.35 * (1 - typical) || phrases[i].hook > 0.6 * phrases[top].hook)).slice(0, 5)]);
  const quiets = heardAt([...good].sort((p, q) => phrases[p].level - 0.3 * phrases[p].voice - (phrases[q].level - 0.3 * phrases[q].voice)).slice(0, Math.max(1, good.length >> 2)));
  const verses = heardAt(good.filter((i) => !hooks.includes(i) && phrases[i].voice > 0.6 * phrases[top].voice && phrases[i].level > 0.3).slice(0, 12));
  tell(1);
  const periods = Array.from(beats.subarray(1), (t, i) => t - beats[i]);
  return {
    frames, beats, meter, first, bars, bpm: (60 * RATE) / middle(periods), drift: share(periods, 0.95) / share(periods, 0.05) - 1, sure: pace.sure, firm: [firm(0), firm(0.5)], oneSure: ranked[0] - ranked[1], key, tuning, roots, halves,
    ...singer, level: loudEighth, told: !!voice, phrases, hooks, quiets, verses, loud: usual, low, crack, hop: HOP,
  };
}
