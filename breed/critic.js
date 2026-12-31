// Whoever judges before the listener does. He reads a score, which costs next to nothing and tells him what it will be like and whether it can be any good; and he listens to
// eight bars of it, and says what is wrong with them. He cannot say that something is fire. He can say that it limps, that it is mud, or that it is the same bar eight times.

import { Fft, hann } from "../song/fft.js";
import { RATE } from "../song/file.js";
import { loudnessOf } from "../play/render.js";
import { size } from "./language.js";

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const mean = (x) => { let s = 0; for (const v of x) s += v; return x.length ? s / x.length : 0; };
const like = (a, b) => { let [xy, xx, yy] = [0, 0, 0]; for (let i = 0; i < a.length; i++) { xy += a[i] * b[i]; xx += a[i] ** 2; yy += b[i] ** 2; } return xx && yy ? xy / Math.sqrt(xx * yy) : 0; };
/** How good a number is that should lie from `b` to `c`, and is as bad as it can be at `a` and `d`: never quite nothing, so that of two bad ones one is still the better. */
const within = (x, a, b, c, d) => clamp(x < b ? (x - a) / (b - a) : x > c ? (d - x) / (d - c) : 1, 0.02, 1);
/** Many goods as one, each as much as it counts: one that is missing is missed, whatever the others are. */
const together = (goods, counts) => { let [s, n] = [0, 0]; for (const k in goods) { const w = counts[k] ?? 1; s += w * Math.log(goods[k]); n += w; } return Math.exp(s / n); };

/** What one hears of a remix without knowing how it was made, each 0 to 1. The archive is laid out by these. */
export const BEHAVIOURS = ["dense", "dark", "chopped", "sung", "lift"];
const DARK = { break: 0.4, studio: 0.4, metal: 0.4, steel: 0.2, "tight-heavy": 0.45, room: 0.45, press: 0.15, cellar: 0.95, wood: 0.7, heavy: 0.5, blast: 0.15, hall: 0.4, machine: 0.45, tight: 0.3, dusty: 0.9, gabber: 0.6 };
const LOWS = { 808: 0.7, torn: 0.55, reese: 0.6, rust: 0.35, own: 0.55 };

/** Reads a score: `{ quality, goods, dense, dark, chopped, sung, lift }`. */
export function read(score, heard, tree = null) {
  const { n, scenes, cuts, tapes, meter } = score, drops = scenes.filter((s) => s.kind === "drop"), bars = drops.reduce((s, x) => s + x.bars, 0), beats = bars * meter;
  const sceneAt = (at) => { let k = 0; while (k + 1 < scenes.length && scenes[k + 1].at <= at + 1e-6) k++; return scenes[k]; };
  const struckIn = (who, src, len) => { let k = 0; for (const e of tapes[who].strokes) if (e.vel >= 0.3 && e.hit !== "hat" && e.hit !== "ride") { const d = (((e.at - src) % (2 * n)) + 2 * n) % (2 * n); if (d < len - 0.05) k++; } return k; };
  const per = heard.meter * 2 * heard.bars, voicedAt = (src) => heard.voiced[((Math.floor(src / (2 * score.pace.beats)) % per) + per) % per] ?? 0;
  // ---- What the drops are made of, bar by bar ----
  const rows = new Map(), rowOf = (at) => { const k = Math.floor((at + 1e-6) / n); if (!rows.has(k)) rows.set(k, { says: [], song: [], drums: 0, known: 0, one: false, back: 0, voice: 0, band: 0, chopped: 0, sung: 0, same: 0, roots: 0 }); return rows.get(k); };
  for (const s of drops) for (let b = 0; b < s.bars; b++) rowOf(s.at + b * n);
  const backs = meter === 4 ? [4, 12] : [4, 8];
  let place = 0;
  for (const c of cuts) {
    while (place + 1 < scenes.length && scenes[place + 1].at <= c.at + 1e-6) place++;
    if (scenes[place].kind !== "drop") continue;
    for (let at = c.at, end = c.at + c.len; at < end - 1e-6;) {
      const bar = Math.floor((at + 1e-6) / n), to = Math.min(end, (bar + 1) * n), long = to - at, in_ = at - bar * n, src = c.src + (at - c.at), r = rowOf(at);
      if (c.who === "one" || c.who === "two") {
        const many = c.rev || c.done === "back" ? 1 : Math.max(c.done && c.done !== "moved" ? 1 : 0, struckIn(c.who, src, long * (c.rate ?? 1)));
        r.drums += c.thin ? 0.3 * many : many; r.says.push(`${c.who[0]}${in_.toFixed(1)}:${(src % (2 * n)).toFixed(1)}${c.done ?? ""}`);
        for (const e of tapes[c.who].strokes) if (!c.rev && (e.hit === "kick" || e.hit === "snare") && e.vel > 0.6) {
          const d = (((e.at - src) % (2 * n)) + 2 * n) % (2 * n), when = in_ + d / (c.rate ?? 1);
          if (d < long * (c.rate ?? 1) - 0.05) { if (when < 0.05) r.one = true; if (e.hit === "snare" && backs.some((b) => Math.abs(b - when) < 0.05)) r.back++; }
        }
      } else if (c.who === "voice" || c.who === "band") {
        const v = c.who === "voice";
        let sung = 0; for (let x = 0; x < long; x += 1) sung += Math.min(1, voicedAt(src + x)) * Math.min(1, long - x);
        r[c.who] += long; if (c.len >= 3.9 && !c.rev && !c.semis && !c.rate && !c.stop) r.known += (v ? Math.max(sung, 0.3 * long) : 0.8 * long); if ((c.done && c.done !== "moved") || c.len <= 4) r.chopped += v ? sung : 0.6 * long; r.same += v ? sung : 0.6 * long;
        if (v) r.sung += sung; r.song.push(`${v ? "v" : "b"}${in_.toFixed(1)}:${((src - bar * n) % (4 * n)).toFixed(1)}${c.done ?? ""}`);
      }
      at = to;
    }
  }
  for (const e of score.strokes) if (sceneAt(e.at).kind === "drop" && e.kit === "gabber") rowOf(e.at).drums += 1;
  const all = [...rows.values()], signs = all.map((r) => r.says.join()), many = new Map(); for (const x of signs) many.set(x, (many.get(x) ?? 0) + 1);
  const dense = all.reduce((s, r) => s + r.drums, 0) / Math.max(1, beats), chopped = all.reduce((s, r) => s + r.chopped, 0) / Math.max(1, all.reduce((s, r) => s + r.same, 0)), sung = mean(all.map((r) => Math.min(1, r.sung / n)));
  const spine = mean(all.map((r) => 0.5 * r.one + 0.25 * Math.min(2, r.back))), fresh = many.size / Math.max(1, all.length), most = Math.max(...many.values()) / Math.max(1, all.length);
  const there = mean(all.map((r) => Math.min(1, Math.max(r.voice, r.band) / n)));
  // ---- How far it goes down, and how often it comes back ----
  const calm = scenes.filter((s) => s.kind === "breath" || s.kind === "open"), depth = (s) => { const src = Math.floor(s.src / (2 * score.pace.beats)), level = mean(Array.from({ length: 16 }, (_, i) => heard.level[(src + i) % heard.level.length] ?? 0)); return 10 * Math.log10(1e-4 + (level * 10 ** (Math.max(s.mix.band, s.mix.voice - 3) / 20)) ** 2 + (s.name === "half" ? 0.12 : 0) + (s.name === "tape" ? 0.06 : 0)); };
  const lift = calm.length ? 2 - mean(calm.map(depth)) : 0, hushes = scenes.filter((s) => s.hush).length, firsts = drops.filter((s) => s.first).length, kinds = new Set(scenes.map((s) => (s.kind === "drop" ? "" : `${s.kind} ${Array.isArray(s.name) ? s.name.join() : s.name}`)));
  // ---- Is the song still itself, does the bass stand under it, does it go somewhere ----
  const known = mean(all.map((r) => Math.min(1, r.known / n))), half = (heard.meter * 4 * score.pace.beats) / heard.halves, root = (src) => heard.roots[((Math.floor((src + 1e-6) / half) % heard.roots.length) + heard.roots.length) % heard.roots.length], bands = cuts.filter((c) => c.who === "band");
  let [stands, asked, b0] = [0, 0, 0]; for (const b of score.basses) if (b.sound !== "own") { while (b0 < bands.length && bands[b0].at + bands[b0].len <= b.at + 1e-6) b0++; const c = bands[b0]; if (c && c.at <= b.at + 1e-6) { asked++; stands += root(c.src + b.at - c.at) === root(b.src); } }
  const units = drops.map((s) => { let t = ""; for (let b = 0; b < s.bars; b++) { const r = rows.get(Math.floor(s.at / n + 1e-6) + b); t += r.says.join() + r.song.join(); } return t; }), goesOn = new Set(units).size / Math.max(1, units.length);
  const one = DARK[tapes.one.kit], two = DARK[tapes.two.kit], sounds = score.basses.map((b) => LOWS[b.sound]), over = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
  const dark = clamp(0.5 * (0.6 * one + 0.4 * two) + 0.35 * (sounds.length ? mean(sounds) : 0.4) + 0.2 - 0.03 * score.semis + (score.wear === "copy" ? 0.1 : 0), 0, 1);
  const goods = {
    dense: within(dense, 1, 2.4, 4.8, 8), spine: within(spine, 0.2, 0.66, 0.97, 1.25), fresh: within(fresh, 0.1, 0.55, 0.95, 1.6), same: within(1 - most, 0.2, 0.8, 1, 2), there: within(there, 0.4, 0.92, 1, 2), chopped: within(chopped, -0.15, 0.25, 0.62, 1.05),
    known: within(known, -0.05, 0.42, 0.88, 1.5), stands: asked > 4 ? within(stands / asked, 0.1, 0.85, 1, 2) : 0.8, goesOn: within(goesOn, 0.2, 0.85, 1, 2),
    sung: heard.sings ? within(sung, -0.12, 0.38, 1, 2) : 1, lift: within(lift, 4, 12, 24, 40), drops: within(firsts, 0, 2, 5, 9), low: within(score.basses.filter((b) => sceneAt(b.at).kind === "drop").length / Math.max(1, bars), -0.5, 1, 9, 16), turns: within(kinds.size, 1, 4, 20, 30), hush: hushes ? 1 : 0.7,
    short: tree ? within(size(tree), 0, 1, 170, 320) : 1,
  };
  return { quality: together(goods, { spine: 2, dense: 1.3, there: 1.5, fresh: 1.2, known: 2, stands: 1.2, goesOn: 1.2, short: 0.6, hush: 0.6, turns: 0.6 }), goods, dense: over(dense, 1.5, 5.5), dark: over(dark, 0.4, 0.92), chopped: clamp(chopped, 0, 1), sung: clamp(sung, 0, 1), lift: over(lift, 6, 26) };
}

// ---- And listens ----

const N = 2048, HOP = 480, EDGES = [30, 70, 130, 230, 420, 800, 1600, 3200, 6000, 10000, 16000];
/** A sound as bands, look by look (a hundredth of a second each): `rows[band][look]`, in power. */
export function bandsOf(l, r) {
  const fft = new Fft(N), w = hann(N), n = Math.ceil(l.length / HOP), rows = Array.from({ length: EDGES.length - 1 }, () => new Float32Array(n + 1)), bins = EDGES.map((f) => Math.round((f * N) / RATE)), re = new Float64Array(N), im = new Float64Array(N);
  for (let t = 0; t < n; t += 2) {
    for (let i = 0; i < N; i++) { const k = t * HOP - N / 2 + i, a = l[k], b = l[k + HOP]; re[i] = a === undefined ? 0 : (a + r[k]) * w[i]; im[i] = b === undefined ? 0 : (b + r[k + HOP]) * w[i]; }
    fft.run(re, im);
    for (let b = 0; b < rows.length; b++) { let [p, q] = [0, 0]; for (let i = Math.max(1, bins[b]); i < Math.max(bins[b] + 1, bins[b + 1]); i++) { const j = N - i, ar = re[i] + re[j], ai = im[i] - im[j], br = im[i] + im[j], bi = re[j] - re[i]; p += ar * ar + ai * ai; q += br * br + bi * bi; } rows[b][t] = p / (N * N); rows[b][t + 1] = q / (N * N); }
  }
  return rows;
}
/** The sharp edges nobody meant, a second. */
export const clicksOf = (l, from = 0, to = l.length) => (cornersOf(l, from, to).length * RATE) / Math.max(1, to - from);
/** Where they are: a corner in the sound with quiet on either side, one that stands far over all about it, or a single sample that is out of line. */
export function cornersOf(l, from = 0, to = l.length) {
  const M = 24, n = Math.floor((to - from) / M), tops = new Float32Array(n), means = new Float32Array(n);
  for (let k = 0; k < n; k++) { let [top, sum] = [0, 0]; for (let i = from + k * M; i < from + (k + 1) * M; i++) { const d = Math.abs((l[i - 1] ?? 0) - 2 * l[i] + (l[i + 1] ?? 0)); if (d > top) top = d; sum += d; } tops[k] = top; means[k] = sum / M; }
  const at = [];
  for (let k = 8; k < n - 8; k++) if (tops[k] > 0.035) { const a = Math.max(means[k - 2], means[k - 3], means[k - 5], means[k - 7]), b = Math.max(means[k + 2], means[k + 3], means[k + 5], means[k + 7]); let round = 0; for (let j = 2; j <= 7; j++) round = Math.max(round, tops[k - j], tops[k + j]); if ((tops[k] > 14 * (a + 2e-4) && tops[k] > 14 * (b + 2e-4)) || (tops[k] > 0.25 && tops[k] > 2.8 * round) || (tops[k] > 0.2 && tops[k] > 1.4 * round && tops[k] > 5.5 * Math.max(0, (means[k] * M - 2 * tops[k]) / (M - 3)))) { at.push(from + k * M); k += 4; } }
  return at;
}
/** Twelve notes, as loud as each is from one sample to another. */
function chromaOf(l, r, spans) {
  const M = 4096, fft = new Fft(M), w = hann(M), hz = RATE / 4 / M;
  return spans.map(([a, b]) => {
    const c = new Float64Array(12), re = new Float64Array(M), im = new Float64Array(M);
    // (A quarter of the rate, each sample the mean of eight.)
    for (let i = 0; i < M; i++) { const k = ((a + b) >> 1) + (i - M / 2) * 4; let s = 0; for (let j = 0; j < 8; j++) s += (l[k + j] ?? 0) + (r[k + j] ?? 0); re[i] = (s / 16) * w[i]; }
    fft.run(re, im);
    for (let i = Math.ceil(170 / hz); i < 1800 / hz; i++) { const m = Math.hypot(re[i], im[i]), p = Math.hypot(re[i - 1], im[i - 1]), q = Math.hypot(re[i + 1], im[i + 1]); if (m > p && m >= q) c[((Math.round(69 + 12 * Math.log2((i * hz) / 440)) % 12) + 12) % 12] += Math.sqrt(m); }
    return c;
  });
}
/** What he says when something is wrong. */
export const WRONG = { beat: "limps", mud: "is mud", thin: "is thin", flat: "is flat", clicks: "clicks", same: "is the same bar again and again", holes: "has holes in it", unlike: "is not that song", lift: "does not drop", voice: "has lost its singer", drums: "has lost its drums", clear: "buries the song", harsh: "hurts", dense: "has nothing going on" };

/**
 * Listens to a part of a remix as it was rendered (`{ l, r, meters }`, from sixteenth `from` on): `{ quality, goods, worst, said, seen }`. `seen` are the numbers. `cloth` is the song it was cut from.
 */
export function listenTo({ l, r, meters }, score, [from, to], cloth) {
  const { step } = score.pace, at = (x) => clamp(Math.round((x - from) * step), 0, l.length), scenes = score.scenes.filter((s) => s.mix.drop && s.at < to && s.at + s.bars * score.n > from), a = at(scenes[0]?.at ?? from), b = at(Math.min(to, scenes.length ? scenes.at(-1).at + scenes.at(-1).bars * score.n : to));
  const rows = bandsOf(l, r), look = (x) => Math.round(x / HOP), [ta, tb] = [look(a), Math.min(rows[0].length - 1, look(b))], sum = rows.map((row) => { let s = 1e-12; for (let t = ta; t < tb; t++) s += row[t]; return s / (tb - ta || 1); }), all = sum.reduce((x, y) => x + y, 0), part = (i, j) => 10 * Math.log10(sum.slice(i, j).reduce((x, y) => x + y, 0) / all);
  // ---- Is it on the beat? What rises, and how far that is from the nearest eighth and sixteenth. ----
  const rise = new Float32Array(rows[0].length);
  for (const [k, row] of rows.entries()) for (let t = 1; t < rise.length; t++) { const up = Math.log(1e-7 + row[t]) - Math.log(1e-7 + row[t - 1]); if (up > 0) rise[t] += up * (k < 2 ? 1.4 : 1); }
  const bin = 24, fold = new Float64Array(bin), eighth = 2 * step;
  for (let t = ta; t < tb; t++) { const e = Math.max(0, rise[t] - 2); const x = ((((t - 0.5) * HOP - a) % eighth) + eighth) % eighth; fold[Math.min(bin - 1, Math.floor((x / eighth) * bin))] += e * e; }
  const wide = (k) => fold[(k + bin) % bin], total = fold.reduce((x, y) => x + y, 0) || 1, on = (wide(-2) + wide(-1) + wide(0) + wide(1) + wide(2) + 0.8 * (wide(10) + wide(11) + wide(12) + wide(13))) / total;
  let [cx, cy] = [0, 0]; fold.forEach((v, k) => { const t = (2 * Math.PI * (k + 0.5)) / bin; cx += v * Math.cos(t); cy += v * Math.sin(t); });
  const late = (Math.atan2(cy, cx) / (2 * Math.PI)) * (eighth / RATE) * 1000, firm = Math.hypot(cx, cy) / total;
  let strikes = 0; const usual = mean(rise.subarray(ta, tb)); for (let t = ta + 1; t < tb - 1; t++) if (rise[t] > 2.2 * usual && rise[t] >= rise[t - 1] && rise[t] > rise[t + 1]) strikes++;
  const beats = Math.max(1, (b - a) / (4 * step));
  // ---- Is each bar like the last? ----
  const bar = (score.n * step) / HOP, whole = Math.floor((tb - ta) / bar), shapes = Array.from({ length: whole }, (_, k) => { const v = []; for (const [i, row] of rows.entries()) { if (i % 2 && i < 9) continue; const own = Array.from({ length: score.n }, (_, q) => { let s = 0; const t0 = Math.round(ta + k * bar + (q * bar) / score.n), t1 = Math.round(ta + k * bar + ((q + 1) * bar) / score.n); for (let t = t0; t < t1; t++) s += row[t]; return Math.log(1e-6 + s / (t1 - t0)); }), m = mean(own); v.push(...own.map((x) => x - m)); } return v; });
  const same = []; for (let i = 0; i < whole; i++) for (let j = i + 1; j < whole; j++) same.push(like(shapes[i], shapes[j]));
  // ---- Has it holes, does it breathe? ----
  const levels = []; for (let t = ta; t < tb; t++) { let s = 0; for (const row of rows) s += row[t]; levels.push(s); }
  let [hole, quiet] = [0, 0]; const floor = 0.0006 * mean(levels), enough = (1.1 * 4 * step) / HOP; for (const x of levels) { if (x < floor) quiet++; else { if (quiet > enough) hole += quiet; quiet = 0; } } if (quiet > enough) hole += quiet;
  let [peaks, blocks] = [0, 0]; for (let i = a; i + 2400 <= b; i += 2400) { let [p, e] = [0, 0]; for (let k = i; k < i + 2400; k++) { const x = 0.5 * (l[k] + r[k]); p = Math.max(p, Math.abs(x)); e += x * x; } if (e > 1e-6) { peaks += 20 * Math.log10(p / Math.sqrt(e / 2400)); blocks++; } }
  const move = levels.length ? Math.sqrt(mean(levels.map((x) => (10 * Math.log10(x + 1e-9) - 10 * Math.log10(mean(levels) + 1e-9)) ** 2))) : 0;
  const loud = loudnessOf(l, r, [[a, b]]), before = a > RATE ? loudnessOf(l, r, [[0, a]]) : null;
  // ---- Is it that song? Its notes where they were cut from, against the same a tritone away or anywhere. ----
  let song = 0, looks = 0;
  if (cloth) {
    const spots = []; for (const c of score.cuts) if ((c.who === "band" || c.who === "voice") && c.at >= from && !c.rev && !c.semis && !c.rate && !c.stop && c.len >= 2) for (let x = 0; x + 2 <= Math.min(c.len, 64); x += 8) if (c.at + x + 4 < to && at(c.at + x) >= a) spots.push([c.at + x, c.src + x, c.who]);
    const some = spots.filter((_, i) => i % Math.max(1, Math.ceil(spots.length / 24)) === 0), mine = chromaOf(l, r, some.map(([x]) => [at(x), at(x) + 4 * step]));
    some.forEach(([, src, who], i) => { const x = cloth.read(who, src * step, 4 * step + 16400), own = chromaOf(...x, [[0, 4 * step]])[0], turned = [1, 6, 11].map((k) => own.map((_, p) => own[(p + k) % 12])); if (own.some((v) => v > 0)) { song += like(mine[i], own) - mean(turned.map((t) => like(mine[i], t))); looks++; } });
    song = looks ? song / looks : 0;
  }
  const lane = (who) => { const x = meters[who].slice(Math.floor(a / step), Math.ceil(b / step)); return 10 * Math.log10(1e-9 + mean(x.map((v) => v * v))); }, drums = lane("drums");
  // ---- Is it heard over all that is struck? ----
  let [over, slots] = [0, 0]; for (let k = Math.floor(a / step); k < Math.floor(b / step) && k < meters.voice.length; k++) { const song_ = Math.hypot(meters.voice[k], meters.band[k]), rest = Math.hypot(meters.drums[k], meters.low[k]); slots++; if (song_ > 1e-3 && song_ > 0.4 * rest) over++; }
  const seen = { clear: slots ? over / slots : 0, on, firm, late, low: part(0, 2), mud: part(3, 5), top: part(7, 10), crest: blocks ? peaks / blocks : 0, move, clicks: 0.5 * (clicksOf(l, a, b) + clicksOf(r, a, b)), same: same.length ? mean(same) : 0, twin: same.length ? Math.max(...same) : 0, holes: hole / (tb - ta || 1), loud, lift: before === null ? 9 : loud - before, song, voice: lane("voice") - drums, band: lane("band") - drums, bass: lane("low") - drums, strikes: strikes / beats };
  const goods = {
    beat: Math.min(within(firm, 0.02, 0.2, 1, 2), within(late, -27, -17, 6, 21)), mud: within(seen.mud, -40, -22, -5.5, -1.5), thin: within(seen.low, -15, -7, -2.4, -0.4), flat: Math.min(within(seen.crest, 4, 8, 25, 40), within(move, 0.8, 2.6, 12, 24)), clicks: within(seen.clicks, -1, 0, 0.8, 4),
    same: Math.min(within(seen.same, -1, -0.5, 0.8, 0.98), within(1 - mean(same.map((x) => +(x > 0.985))), 0, 0.75, 1, 2)), holes: within(seen.holes, -1, 0, 0.03, 0.2), unlike: cloth && looks > 3 ? within(song, -0.03, 0.17, 2, 3) : 1, lift: within(seen.lift, 0, 6, 22, 40),
    clear: within(seen.clear, 0.1, 0.72, 1, 2), voice: within(Math.max(seen.voice, seen.band), -20, -5.5, 3, 12), drums: within(Math.max(seen.voice, seen.band), -40, -30, 1, 9), harsh: within(seen.top, -40, -20, -5, -1.5), dense: within(seen.strikes, 0.5, 1.6, 7, 11),
  };
  const worst = Object.keys(goods).reduce((x, y) => (goods[y] < goods[x] ? y : x));
  return { quality: together(goods, { beat: 1.8, unlike: 2.4, clicks: 1.2, same: 1.2, lift: 1.3, voice: 1, clear: 2, dense: 0.6, thin: 0.7, harsh: 0.7 }) * clamp(goods[worst] * 2.5, 0.1, 1), goods, worst, said: goods[worst] < 0.4 ? WRONG[worst] : "", seen };
}
