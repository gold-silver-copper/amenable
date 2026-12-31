// The song as cloth to cut: its voice, its band and its drums, each laid on the remix's own grid, so that every beat of it is as long as every other to the
// sample. A bar is made when somebody first asks for it. Voice and band keep their pitch (or are given another); drums are only played faster or slower, for they lose
// their edge otherwise.

import { Fft, hann } from "./fft.js";
import { RATE } from "./file.js";
import { between } from "../sound/tape.js";

/** Samples a bar goes on past its end, so that the next can take over. */
const LAP = 480;
/** The most bars kept of all voices together. */
const MOST = 150;
export const SLOW = 160, QUICK = 206;

/** The paces at which a song may be remixed, the one that bends it least first: `{ tempo, step (samples of a sixteenth), beats (of the remix to one of the song), speed }`. */
export function pacesOf({ bpm }) {
  const all = [];
  for (const beats of [1, 2]) for (let tempo = SLOW; tempo <= QUICK; tempo += 2) {
    const speed = tempo / (bpm * beats);
    all.push({ tempo, beats, speed, bends: Math.abs(Math.log2(speed)) + 0.15 * Math.abs(Math.log2(tempo / 178)) + (speed < 0.8 || speed > 1.36 ? 1 : 0) });
  }
  const out = [];
  // (Two that are nearly alike are one.)
  for (const p of all.sort((a, b) => a.bends - b.bends)) if (out.length < 3 && out.every((o) => Math.abs(o.tempo / p.tempo - 1) > 0.055)) out.push(p);
  return out.map(({ tempo, beats, speed }) => { const step = Math.round((60 * RATE) / tempo / 4); return { tempo: (60 * RATE) / 4 / step, step, beats, speed }; });
}
/** How many semitones up the song goes: as it is, as high as its speed makes it, or further. */
export function semisOf(pitch, { speed }) {
  const own = Math.max(-4, Math.min(5, Math.round(12 * Math.log2(speed))));
  return { own: 0, with: own, up: Math.min(6, Math.max(own, 0) + 3), down: Math.max(-5, Math.min(own, 0) - 3) }[pitch];
}

/** Of five, the middle. */
const median = (a, b, c, d, e) => { const f = Math.max(Math.min(a, b), Math.min(c, d)), g = Math.min(Math.max(a, b), Math.max(c, d)); return Math.max(Math.min(e, f), Math.min(Math.max(e, f), g)); };
/**
 * Who leads and what is struck in a stretch of a song, where no net has told: what stands in the middle, holds its pitch and lies where voices do; and what is over at once at all pitches.
 * It is a guess. `[voice l, voice r, drums l, drums r]`.
 */
export function guessed(l, r) {
  const N = 2048, hop = 512, fft = new Fft(N), w = hann(N), n = Math.ceil(l.length / hop) + 4, half = N / 2, out = [0, 1, 2, 3].map(() => new Float32Array(l.length)), kept = [], mags = [], mids = [];
  for (let t = 0; t < n; t++) {
    const re = new Float64Array(N), im = new Float64Array(N), m = new Float32Array(half + 1), c = new Float32Array(half + 1);
    for (let i = 0; i < N; i++) { const k = (t - 2) * hop + i; re[i] = (l[k] ?? 0) * w[i]; im[i] = (r[k] ?? 0) * w[i]; }
    fft.run(re, im);
    for (let k = 1; k <= half; k++) {
      const j = N - k, a = re[k] + re[j], b = im[k] - im[j], u = im[k] + im[j], v = re[j] - re[k], both = a * a + b * b + u * u + v * v;
      m[k] = Math.sqrt(both); c[k] = both > 1e-12 ? 1 - ((a - u) ** 2 + (b - v) ** 2) / both : 0;
    }
    kept.push([re, im]); mags.push(m); mids.push(c);
  }
  const none = new Float32Array(half + 1), re = [0, 1].map(() => new Float64Array(N)), im = [0, 1].map(() => new Float64Array(N)), look = (t) => mags[t] ?? none, hz = RATE / N;
  for (let t = 0; t < n; t++) {
    const [a, b] = kept[t], m = mags[t], c = mids[t], [p2, p1, n1, n2] = [look(t - 11), look(t - 5), look(t + 5), look(t + 11)];
    for (let k = 0; k <= half; k++) {
      const f = k * hz, holds = median(p2[k], p1[k], m[k], n1[k], n2[k]), wide = median(m[k - 9] ?? 0, m[k - 4] ?? 0, m[k], m[k + 4] ?? 0, m[k + 9] ?? 0), h = holds * holds, s = wide * wide * (f < 150 ? 1.6 : 1);
      const drum = s + h > 0 ? s / (s + h) : 0, sung = f < 160 || f > 9000 ? 0 : Math.min(1, (f - 160) / 90) * Math.max(0, Math.min(1, (c[k] - 0.55) / 0.35)), v = (1 - drum) * sung, d = drum ** 1.5, j = (N - k) % N;
      re[0][k] = a[k] * v; im[0][k] = b[k] * v; re[0][j] = a[j] * v; im[0][j] = b[j] * v;
      re[1][k] = a[k] * d; im[1][k] = b[k] * d; re[1][j] = a[j] * d; im[1][j] = b[j] * d;
    }
    for (let q = 0; q < 2; q++) {
      fft.run(im[q], re[q]);
      const [x, y] = [out[2 * q], out[2 * q + 1]];
      for (let i = 0; i < N; i++) { const k = (t - 2) * hop + i; if (k >= 0 && k < x.length) { const g = w[i] / (1.5 * N); x[k] += re[q][i] * g; y[k] += im[q][i] * g; } }
    }
  }
  return out;
}

/**
 * Sound as long as asked for and at its own pitch times `pitch`: `n` samples of which each lies at `from(i)` in it. It is laid down in grains, each going on from the last as long as it is nearly where it
 * should be, and else moved to where it looks alike.
 */
export function woven(l, r, from, n, pitch, { grain = 1200, reach = 480 } = {}) {
  const L = new Float32Array(n), R = new Float32Array(n), last = l.length - 3, H = grain, near = 0.006 * RATE, small = new Float32Array((l.length >> 2) + 1), whole = pitch === 1;
  for (let i = 0; i + 3 < l.length; i += 4) small[i >> 2] = l[i] + l[i + 1] + l[i + 2] + l[i + 3] + r[i] + r[i + 1] + r[i + 2] + r[i + 3];
  const fall = Float64Array.from({ length: H }, (_, i) => 0.5 + 0.5 * Math.cos((Math.PI * i) / H));
  let c = 0;
  for (let g = 0; g * H < n + H; g++) {
    const o = g * H, should = from(o);
    if (!g) c = should; else {
      const goes = c + H * pitch;
      c = Math.abs(goes - should) <= near ? goes : alike(small, l, r, goes, should, reach, H, pitch);
    }
    if (whole) c = Math.round(c);
    for (let d = g ? -H : 0; d < H; d++) {
      const i = o + d, p = c + d * pitch;
      if (i < 0 || i >= n || p < 1 || p > last) continue;
      const w = d < 0 ? 1 - fall[H + d] : fall[d];
      if (whole) { L[i] += l[p] * w; R[i] += r[p] * w; } else { const k = p | 0, t = p - k; L[i] += between(l, k, t) * w; R[i] += between(r, k, t) * w; }
    }
  }
  return [L, R];
}
/** Where near `should` a sound goes on most as it does at `goes`. */
function alike(small, l, r, goes, should, reach, H, pitch) {
  const a = Math.round(goes / 4), many = Math.round((H * pitch * 1.4) / 4), from = -Math.round((H * pitch) / 4), far = Math.round(reach / 4), mid = Math.round(should / 4);
  let [best, at] = [-Infinity, mid];
  for (let d = -far; d <= far; d++) {
    const b = mid + d;
    let [xy, yy] = [0, 1e-9];
    for (let i = 0; i < many; i += 2) { const x = small[a + from + i] || 0, y = small[b + from + i] || 0; xy += x * y; yy += y * y; }
    const fits = (xy > 0 ? xy * xy : -xy * xy) / yy;
    if (fits * (1 - 0.1 * Math.abs(d / far)) > best) { best = fits * (1 - 0.1 * Math.abs(d / far)); at = b; }
  }
  // (To the sample.)
  let [top, to] = [-Infinity, 4 * at]; const o = goes - Math.round(goes);
  for (let d = -5; d <= 5; d++) {
    const b = 4 * at + d; let xy = 0, yy = 1e-9;
    for (let i = -(H >> 1); i < H >> 1; i += 3) { const p = Math.round(goes) + i, q = b + i, x = (l[p] || 0) + (r[p] || 0), y = (l[q] || 0) + (r[q] || 0); xy += x * y; yy += y * y; }
    const fits = xy / Math.sqrt(yy); if (fits > top) { top = fits; to = b; }
  }
  return to + o;
}

export class Cloth {
  /** `song` and its `parts` (or null), what was heard of it, its pace and how many semitones up. */
  constructor(song, parts, heard, pace, semis) {
    Object.assign(this, { song, parts, heard, pace, semis, pitch: 2 ** (semis / 12) });
    this.beat = 4 * pace.beats * pace.step; this.long = heard.meter * this.beat; this.all = this.long * heard.bars;
    this.kept = new Map(); this.told = new Map();
  }
  /** Voice, band and drums as they are in the song from one sample to another. */
  apart(from, to) {
    const { song, parts } = this, n = to - from, cut = (x) => { const y = new Float32Array(n), a = Math.max(0, -from); if (from + a < x.length) y.set(x.subarray(Math.max(0, from), Math.min(x.length, to)), a); return y; };
    const [l, r] = [cut(song.l), cut(song.r)];
    let v, w, d, e;
    if (parts?.voice && parts?.drums) [v, w, d, e] = [parts.voice.l, parts.voice.r, parts.drums.l, parts.drums.r].map(cut); else [v, w, d, e] = guessed(l, r);
    for (let i = 0; i < n; i++) { l[i] -= v[i] + d[i]; r[i] -= w[i] + e[i]; }
    return { voice: [v, w], band: [l, r], drums: [d, e] };
  }
  /** One bar of the song, all three. */
  bar(b) {
    const { heard: { beats, first, meter }, kept, beat, long, pitch } = this;
    if (kept.has(b)) { const x = kept.get(b); kept.delete(b); kept.set(b, x); return x; }
    const f = first + b * meter, last = beats.length - 1, where = (i) => (i <= last ? beats[i] : beats[last] + (i - last) * (beats[last] - beats[last - 1])), edge = 6000, from = Math.floor(where(f)) - edge, to = Math.ceil(where(f + meter)) + edge;
    const at = (o) => { const k = Math.max(0, Math.floor(o / beat)), a = where(f + k); return a + ((where(f + k + 1) - a) * (o - k * beat)) / beat - from; }, n = long + LAP, x = this.apart(from, to);
    const [dl, dr] = [new Float32Array(n), new Float32Array(n)], most = x.drums[0].length - 3;
    for (let i = 0; i < n; i++) { const p = at(i); if (p > 1 && p < most) { const k = p | 0; dl[i] = between(x.drums[0], k, p - k); dr[i] = between(x.drums[1], k, p - k); } }
    const made = { voice: woven(...x.voice, at, n, pitch, { grain: 1000, reach: 420 }), band: woven(...x.band, at, n, pitch, { grain: 1500, reach: 620 }), drums: [dl, dr] };
    kept.set(b, made);
    if (kept.size > MOST / 3) kept.delete(kept.keys().next().value);
    return made;
  }
  /** `n` samples of `who`, from a sample of the remix's own grid on (0 is the song's first one). After its last bar comes its first. */
  read(who, from, n) {
    const { long, all, heard: { bars } } = this, L = new Float32Array(n), R = new Float32Array(n);
    from = ((Math.round(from) % all) + all) % all;
    for (let i = 0; i < n;) {
      const at = from + i, b = Math.floor(at / long), o = at - b * long, many = Math.min(n - i, long - o), [l, r] = this.bar(b % bars)[who];
      L.set(l.subarray(o, o + many), i); R.set(r.subarray(o, o + many), i);
      // (Where one bar goes over into the next, the last is let ring out under it.)
      if (i && o === 0) { const [p, q] = this.bar((b + bars - 1) % bars)[who]; for (let k = 0; k < Math.min(LAP, many); k++) { const g = k / LAP; L[i + k] = L[i + k] * g + p[long + k] * (1 - g); R[i + k] = R[i + k] * g + q[long + k] * (1 - g); } }
      i += many;
    }
    return [L, R];
  }
  /** Where the remix's grid has a sample of the song. */
  place(sample) {
    const { heard: { beats, first }, beat } = this;
    let [a, b] = [0, beats.length - 1];
    while (b - a > 1) { const m = (a + b) >> 1; if (beats[m] <= sample) a = m; else b = m; }
    return (a - first + (sample - beats[a]) / (beats[a + 1] - beats[a])) * beat;
  }
  /** Where syllables begin on the grid, in samples, in order. */
  get starts() { return (this.begins ??= this.heard.starts.map((s) => this.place(s)).filter((x) => x >= 0)); }
  /** The syllable that begins nearest to a place, if one does within `reach` samples. */
  start(at, before, after) {
    const { starts } = this;
    let [a, b] = [0, starts.length];
    while (a < b) { const m = (a + b) >> 1; if (starts[m] < at - before) a = m + 1; else b = m; }
    return a < starts.length && starts[a] <= at + after ? starts[a] : null;
  }
}
