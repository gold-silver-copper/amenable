// What an ear would notice, in numbers: how loud each part of a remix is, whether it is ever silent, whether what is struck is on its beat, how much of
// it is the song, and how its sound is spread from low to high.
import { Fft, hann } from "../hear/fft.js";
import { Renderer } from "../engine/render.js";
import { staged } from "../ghost/song.js";

const RATE = 48000, db = (x) => 10 * Math.log10(x + 1e-12), mean = (x) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);
/** Loudness as broadcasters weigh it (ITU BS.1770): the power of each tenth of a second. */
export function tenths(l, r) {
  const out = new Float64Array(Math.floor(l.length / 4800));
  for (const x of [l, r]) {
    let [a1, a2, b1, b2, c1, c2, d1, d2] = [0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < out.length * 4800; i++) {
      const v = x[i], y = 1.53512485958697 * v - 2.69169618940638 * a1 + 1.19839281085285 * a2 + 1.69065929318241 * b1 - 0.73248077421585 * b2; a2 = a1; a1 = v; b2 = b1; b1 = y;
      const z = y - 2 * c1 + c2 + 1.99004745483398 * d1 - 0.99007225036621 * d2; c2 = c1; c1 = y; d2 = d1; d1 = z; out[(i / 4800) | 0] += (z * z) / 4800;
    }
  }
  return out;
}
export const lufs = (t, a = 0, b = t.length) => -0.691 + db(mean([...t.subarray(a, b)]));
const BANDS = [[25, 60], [60, 120], [120, 250], [250, 500], [500, 1000], [1000, 2000], [2000, 4000], [4000, 8000], [8000, 16000]];
/** How much of it lies in each band, against all of it (dB). */
export function spread(l, r) {
  const N = 4096, fft = new Fft(N), w = hann(N), out = BANDS.map(() => 0);
  for (let at = 0; at + N < l.length; at += 3 * N) { const re = Float64Array.from({ length: N }, (_, i) => l[at + i] * w[i]), im = Float64Array.from({ length: N }, (_, i) => r[at + i] * w[i]); fft.run(re, im); BANDS.forEach(([a, b], k) => { for (let i = Math.ceil((a * N) / RATE); i < (b * N) / RATE; i++) out[k] += re[i] ** 2 + im[i] ** 2 + re[N - i] ** 2 + im[N - i] ** 2; }); }
  const all = out.reduce((a, b) => a + b, 0); return out.map((x) => db(x / all));
}
/** How much of what is suddenly there lies within 12 ms of a sixteenth of the score's bars; by chance it would be `chance`. */
export function onGrid(l, r, score, meter) {
  const hop = 240, n = Math.floor(l.length / hop) - 1, e = new Float64Array(n); let last = 0;
  for (let t = 0; t < n; t++) { let s = 0; for (let i = 0; i < hop; i++) { const x = l[t * hop + i] + r[t * hop + i], y = x - 0.95 * last; last = x; s += y * y; } e[t] = Math.log(1 + 3000 * Math.sqrt(s / hop)); }
  let on = 0, all = 0; const grid = [];
  for (let b = 0; b + 1 < score.at.length; b++) for (let k = 0; k < 4 * meter; k++) grid.push(score.at[b] + ((score.at[b + 1] - score.at[b]) * k) / (4 * meter));
  for (let t = 3, g = 0; t < n && t * hop < score.sounding; t++) { const d = Math.max(0, e[t] - Math.max(e[t - 1], e[t - 2], e[t - 3])) ** 2, f = t * hop + hop / 2; while (g + 1 < grid.length && Math.abs(grid[g + 1] - f) < Math.abs(grid[g] - f)) g++; all += d; if (Math.abs(grid[g] - f) < 576 + hop / 2) on += d; }
  return { on: on / all, chance: (2 * 696) / (score.at[1] / (4 * meter)) };
}
/** Who is how loud: the same score with only some of its players, `{ song, drums, bass, others }` in LUFS where it is hot and where it is not. */
export function whose(score, reel) {
  const of = (maker) => (maker === "reel" ? "song" : maker === "drums" ? "drums" : ["reese", "sub808", "acid", "wobble"].includes(maker) ? "bass" : "others"), groups = score.players.map((name) => of(score.who[name][0])), out = {};
  for (const g of ["song", "drums", "bass", "others"]) {
    if (!groups.includes(g)) continue;
    const s = { ...score, events: score.events.filter((e) => groups[e.p] === g) }, l = new Float32Array(score.frames), r = new Float32Array(score.frames), [a, b] = staged(s, reel); new Renderer(a, { ...b, master: { loud: -12, top: 0 } }).fill(l, r);
    const t = tenths(l, r), at = (hot) => { const own = score.sections.filter((x) => (x.heat >= 0.9) === hot).flatMap((x) => [...t.subarray(Math.floor(x.f / 4800), Math.floor((x.f + x.n) / 4800))]); return own.length ? (-0.691 + db(mean(own)) + 12).toFixed(0) : "-"; };
    out[g] = `${at(true)}/${at(false)}`;
  }
  return out;
}
/** Samples that jump far more than those about them. (A hat is some of them too: so a song's own are counted beside.) */
export function clicks(x, from = 2, to = x.length) { let e = 1e-5, n = 0; for (let i = from; i < to; i++) { const d = Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]); if (d > 14 * e && d > 0.02) n++; e += (d - e) * 0.002; } return n; }
export function measured(l, r, score, meter) {
  const t = tenths(l, r), loud = (s) => lufs(t, Math.floor(s.f / 4800), Math.max(Math.floor(s.f / 4800) + 1, Math.floor((s.f + s.n) / 4800))), hot = score.sections.filter((s) => s.heat >= 0.99).map(loud), still = score.sections.filter((s) => s.heat < 0.6 && s.bars >= 4).map(loud), end = Math.floor(score.sounding / 4800);
  let hole = 0, longest = 0, peak = 0, jumps = 0; for (let i = 0; i < end; i++) { hole = db(t[i]) < -58 ? hole + 1 : 0; longest = Math.max(longest, hole); }
  for (const x of [l, r]) for (let i = 2; i < x.length; i++) { peak = Math.max(peak, Math.abs(x[i])); }
  const beats = score.players.map((name) => score.who[name][0] === "drums"), quiet = score.sections.filter((s) => s.heat < 0.6 && !score.events.some((e) => beats[e.p] && e.f < s.f + s.n && e.f + e.n > s.f));
  let seconds = 0; for (const s of quiet) { jumps += clicks(l, s.f + 2, s.f + s.n); seconds += s.n / RATE; }
  const grid = onGrid(l, r, score, meter);
  return { lufs: lufs(t, 0, end), hot: hot.length ? mean(hot) : NaN, still: still.length ? mean(still) : NaN, least: Math.min(...score.sections.filter((s) => s.bars >= 2).map(loud)), hole: longest / 10, peak: 20 * Math.log10(peak), jumps: jumps / Math.max(1, seconds), on: grid.on, chance: grid.chance, spread: spread(l, r) };
}
export const row = (m) => `LUFS ${m.lufs.toFixed(1)} hot ${m.hot.toFixed(1)} still ${m.still.toFixed(1)} least ${m.least.toFixed(1)} | hole ${m.hole.toFixed(1)}s peak ${m.peak.toFixed(1)} jumps ${m.jumps.toFixed(1)}/s | on the grid ${(100 * m.on).toFixed(0)}% (chance ${(100 * m.chance).toFixed(0)}%) | ${m.spread.map((x) => x.toFixed(0)).join(" ")}`;
