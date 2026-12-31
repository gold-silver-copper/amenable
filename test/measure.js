// What an ear would notice, in numbers. Nobody who works on this can hear it.
import { Fft, hann } from "../ears/fft.js";
import { Biquad } from "../players/dsp.js";

const RATE = 48000;
const db = (x) => 10 * Math.log10(Math.max(x, 1e-12));
const at = (all, p) => { const s = [...all].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0; };

/** Loudness as ITU-R BS.1770 has it: `all` of it, and that of each stretch of three seconds, one every second. */
export function loudness({ l, r }) {
  const step = RATE / 10, many = Math.floor(l.length / step), tenth = new Float64Array(many);
  for (const x of [l, r]) {
    const shelf = new Biquad(RATE, "shelf", 1682, 0.707, 4), high = new Biquad(RATE, "high", 38, 0.5);
    for (let k = 0; k < many; k++) { let e = 0; for (let i = k * step; i < (k + 1) * step; i++) { const y = high.run(shelf.run(x[i])); e += y * y; } tenth[k] += e / step; }
  }
  const over = (from, n) => { let s = 0; for (let k = from; k < from + n; k++) s += tenth[k]; return s / n; }, lufs = (e) => -0.691 + db(e), blocks = Array.from({ length: Math.max(1, many - 3) }, (_, k) => over(k, 4)).filter((e) => lufs(e) > -70), gate = lufs(blocks.reduce((a, b) => a + b, 0) / blocks.length) - 10, kept = blocks.filter((e) => lufs(e) > gate);
  const short = []; for (let k = 0; k + 30 <= many; k += 10) short.push(lufs(over(k, 30)));
  return { all: lufs(kept.reduce((a, b) => a + b, 0) / kept.length), short };
}

/** Steps in the sound that no drum makes: a sample far off the line its neighbours lie on, where all about it is smooth. Where they are, in seconds. */
export function clicks({ l, r }) {
  const out = [];
  for (const x of [l, r]) for (let i = 70, last = -RATE; i < x.length - 70; i++) {
    const d = Math.abs(x[i] - x[i - 1]);
    if (d < 0.12 || i - last < 2400) continue;
    let e = 0;
    for (let k = 3; k < 60; k++) e += (x[i - k] - x[i - k - 1]) ** 2 + (x[i + k] - x[i + k - 1]) ** 2;
    if (d > 14 * Math.sqrt(e / 114)) { out.push(i / RATE); last = i; }
  }
  return out;
}
/** Silences of so many seconds and more, under -52 dB, but for the end: `[from, seconds]`. */
export function holes({ l, r }, least = 0.7) {
  const out = [], step = 480;
  let from = null, end = l.length; while (end > 0 && Math.abs(l[end - 1]) < 0.002) end--;
  for (let i = 0; i + step <= end; i += step) { let top = 0; for (let k = i; k < i + step; k++) top = Math.max(top, Math.abs(l[k]), Math.abs(r[k])); if (top < 0.0025) from ??= i; else { if (from !== null && i - from > least * RATE) out.push([from / RATE, (i - from) / RATE]); from = null; } }
  return out;
}

const N = 2048, HOP = 480, EDGES = [30, 60, 120, 240, 480, 960, 1920, 3840, 7680, 16000];
/** Look by look: how much begins, the power in nine bands an octave wide, and the twelve notes. */
export function looks({ l, r }) {
  const fft = new Fft(N), w = hann(N), re = new Float64Array(N), im = new Float64Array(N), many = Math.floor((l.length - N) / HOP), struck = new Float32Array(many), bands = [], notes = [];
  let was = new Float64Array(N / 2);
  for (let t = 0; t < many; t++) {
    for (let i = 0; i < N; i++) { re[i] = 0.5 * (l[t * HOP + i] + r[t * HOP + i]) * w[i]; im[i] = 0; }
    fft.run(re, im);
    const now = new Float64Array(N / 2), band = new Float32Array(9), note = new Float32Array(12);
    for (let i = 1; i < N / 2; i++) {
      const p = re[i] ** 2 + im[i] ** 2, f = (i * RATE) / N; now[i] = Math.log1p(10 * Math.sqrt(p)); if (now[i] > was[i]) struck[t] += now[i] - was[i];
      const k = EDGES.findIndex((e) => f < e) - 1; if (k >= 0) band[k] += p;
    }
    was = now; bands.push(band); notes.push(note);
  }
  // (Notes want a longer look, or those of a song that was moved by a semitone are not the same notes.)
  const M = 16384, long = new Fft(M), v = hann(M), a = new Float64Array(M), b = new Float64Array(M);
  for (let t = 0; t < many; t += 10) {
    for (let i = 0; i < M; i++) { a[i] = (l[t * HOP + i - M / 2] ?? 0) * v[i]; b[i] = (r[t * HOP + i - M / 2] ?? 0) * v[i]; }
    long.run(a, b); const note = notes[t]; let was = 0;
    for (let i = 60; i < 850; i++) { const m = Math.hypot(a[i], b[i]); if (m > was && m > Math.hypot(a[i + 1], b[i + 1])) note[((Math.round(12 * Math.log2((i * RATE) / M / 440)) % 12) + 21) % 12] += Math.sqrt(m); was = m; }
  }
  return { struck, bands, notes };
}
/** How much more begins on the sixteenths of the score than between them, as a ratio: 1 if the drums do not care; and the same of the beats alone. */
export function onBeat({ struck }, bars) {
  const mean = (all) => all.reduce((a, b) => a + b, 0) / Math.max(1, all.length), near = (f) => { const t = Math.round((f - N / 2 + 400) / HOP); let m = 0; for (let d = -1; d <= 1; d++) m = Math.max(m, struck[t + d] ?? 0); return m; }, on = [], off = [], beats = [];
  for (const b of bars) if (!b.rings) for (let k = b.first; k < b.S; k++) { const f = b.f + (k - b.first) * b.step; if (k % 4 === 0) beats.push(near(f)); if (k % 2 === 0) on.push(near(f)); off.push(near(f + b.step / 2)); }
  return { steps: mean(on) / mean(off), beats: mean(beats) / mean(off) };
}
/** How like two remixes are: their loudness and their colour from beginning to end, in a hundred pieces each. 1 is the same. */
export function likeness(a, b) {
  const face = ({ bands }) => { const v = []; for (let k = 0; k < 100; k++) { const from = Math.floor((k * bands.length) / 100), to = Math.floor(((k + 1) * bands.length) / 100); for (let i = 0; i < 9; i++) { let s = 0; for (let t = from; t < to; t++) s += bands[t][i]; v.push(db(s / (to - from))); } } for (let i = 0; i < 9; i++) { let m = 0; for (let k = 0; k < 100; k++) m += v[9 * k + i] / 100; for (let k = 0; k < 100; k++) v[9 * k + i] -= m; } return v; }, [x, y] = [face(a), face(b)];
  let [xy, xx, yy] = [0, 1e-9, 1e-9]; for (let i = 0; i < x.length; i++) { xy += x[i] * y[i]; xx += x[i] ** 2; yy += y[i] ** 2; }
  return xy / Math.sqrt(xx * yy);
}
/** How much of the time the song goes on by itself for a beat and more, unturned and at its own pitch; and for a bar's half and more: parts of the whole, from the score. */
export function plain(bars) {
  let [all, beat, half, voice] = [0, 0, 0, 0];
  for (const b of bars) if (!b.rings) { const n = b.S - b.first, sum = (row, least) => row.reduce((s, [at, len, , how]) => s + (len >= least && !(how & 7) ? Math.min(len, b.S - at) : 0), 0); all += n; beat += Math.min(n, Math.max(sum(b.drawn.song, 4), sum(b.drawn.voice, 4))); half += Math.min(n, Math.max(sum(b.drawn.song, b.S / 2), sum(b.drawn.voice, b.S / 2))); voice += Math.min(n, sum(b.drawn.voice, b.S / 2)); }
  return { beat: beat / all, half: half / all, voice: voice / all };
}
/** Whether its notes are the song's: how alike the notes of each bar are with those of the place in the song it was taken from, against any other place, as how often the right one wins. */
export function songIn(remix, song, bars, semis) {
  const sum = (notes, from, to) => { const v = new Float32Array(12); for (let t = Math.max(0, from); t < Math.min(notes.length, to); t++) for (let i = 0; i < 12; i++) v[i] += notes[t][i]; return v; }, like = (a, b) => { let [xy, xx, yy] = [0, 1e-12, 1e-12]; const [m, n] = [a, b].map((v) => v.reduce((x, y) => x + y) / 12); for (let i = 0; i < 12; i++) { xy += (a[i] - m) * (b[i] - n); xx += (a[i] - m) ** 2; yy += (b[i] - n) ** 2; } return xy / Math.sqrt(xx * yy); }, turned = (v, by) => v.map((_, i) => v[(((i - by) % 12) + 12) % 12]);
  let [same, other, n] = [0, 0, 0];
  for (const b of bars) if (!b.rings && b.n > 20000) { const mine = sum(remix.notes, Math.round(b.f / HOP), Math.round((b.f + b.n) / HOP)), by = Math.round(semis), here = (f) => turned(sum(song.notes, Math.round(f / HOP), Math.round((f + b.n) / HOP)), by); same += like(mine, here(b.at)); other += like(mine, here((b.at + 0.37 * song.notes.length * HOP) % (song.notes.length * HOP - b.n))); n++; }
  return { same: same / n, other: other / n };
}
export function row(name, sound, bars) {
  const { all, short } = loudness(sound), seen = looks(sound); let peak = 0; for (const x of [sound.l, sound.r]) for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
  const struck = Float64Array.from(bars.flatMap((b) => b.events.filter((e) => /^(hit|break|drums|bass)$/.test(e.t) || e.crush).map((e) => e.f / RATE))).sort(), drum = (x) => { let [a, z] = [0, struck.length - 1]; while (z - a > 1) { const m = (a + z) >> 1; if (struck[m] <= x) a = m; else z = m; } return struck[a] <= x && x - struck[a] < 0.008; };
  // (A stroke is steep too: only what is not one is a click.)
  const beat = onBeat(seen, bars), steep = clicks(sound), c = steep.filter((x) => !drum(x)), h = holes(sound), p = plain(bars), loud = seen.bands.filter((b) => b.reduce((x, y) => x + y) > 0), whole = Array.from({ length: 9 }, (_, i) => loud.reduce((s, b) => s + b[i], 0)), power = whole.reduce((a, b) => a + b);
  console.log(`MIX ${name.padEnd(22)} ${(sound.l.length / RATE).toFixed(0).padStart(4)} s | ${all.toFixed(1).padStart(6)} LUFS, loud ${at(short, 0.92).toFixed(1).padStart(6)} middle ${at(short, 0.5).toFixed(1).padStart(6)} quiet ${at(short, 0.08).toFixed(1).padStart(6)} | peak ${(20 * Math.log10(peak)).toFixed(1)} | on the step x${beat.steps.toFixed(2)}, beat x${beat.beats.toFixed(2)} | clicks ${c.length} of ${steep.length} steep${c.length ? ` (${c.slice(0, 6).map((x) => { const e = bars.flatMap((b) => b.events).findLast((e) => e.f / RATE <= x); return `${x.toFixed(2)} ${e?.t} ${e?.gate ? "gate" : e?.semis ?? ""}${e?.rate?.toFixed(2) ?? ""} ${((x - e?.f / RATE) * 1000).toFixed(0)}ms`; }).join(", ")})` : ""} holes ${h.map(([a, n]) => `${a.toFixed(1)}+${n.toFixed(1)}`).join(" ") || 0} | plain ${(100 * p.beat).toFixed(0)}%/${(100 * p.half).toFixed(0)}%/${(100 * p.voice).toFixed(0)}% | bands ${whole.map((x) => db(x / power).toFixed(0).padStart(3)).join(" ")}`);
  return seen;
}
