// The beat of the song, though it drifts: how fast it goes at each moment, where each beat falls to the millisecond, and which are ones.

import { RATE } from "../net/file.js";
import { FINE, FPS, HOP, PARTS, SLOW } from "./frames.js";

const mean = (x, a = 0, b = x.length) => { let s = 0; for (let i = a; i < b; i++) s += x[i]; return b > a ? s / (b - a) : 0; };
export const middle = (all) => { const s = Float64Array.from(all).sort(); return s.length ? s[s.length >> 1] : 0; };
const spread = (x) => { const m = mean(x); let s = 0; for (const y of x) s += (y - m) ** 2; return Math.sqrt(s / Math.max(1, x.length)); };

/** How much is struck at each look: the drums first, then the bed, and the voice least. */
function strokes(looks) {
  const { count } = looks, out = new Float32Array(count), much = { drums: 1, bed: 0.6, voice: 0.2 };
  for (const p of PARTS) {
    const { fresh, level } = looks[p], s = spread(fresh), loud = level.reduce((n, x) => n + (x > -42), 0) / count;
    if (s > 1e-6 && loud > 0.05) for (let i = 0; i < count; i++) out[i] += (much[p] * Math.min(6, fresh[i] / s));
  }
  // What stands over the half second about it.
  const wide = FPS >> 2, sums = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) sums[i + 1] = sums[i] + out[i];
  const flat = out.map((x, i) => { const a = Math.max(0, i - wide), b = Math.min(count, i + wide + 1); return Math.max(0, x - (sums[b] - sums[a]) / (b - a)); });
  const s = spread(flat) || 1;
  return flat.map((x, i) => (0.25 * (flat[i - 1] ?? 0) + 0.5 * x + 0.25 * (flat[i + 1] ?? 0)) / s);
}

const SLOWEST = 60, STEP = 0.01, PACES = 121;
const pace = (k) => SLOWEST * Math.exp(STEP * k);
/** Looks from one beat to the next, at each two and a half seconds: the way through all paces that is likest the song and turns least. */
function paces(hits) {
  const wide = 12 * FPS, hop = Math.round(2.5 * FPS), many = Math.max(1, Math.ceil((hits.length - wide / 2) / hop)), most = Math.ceil((4 * 60 * FPS) / SLOWEST) + 2;
  const own = Array.from({ length: PACES }, (_, k) => Math.exp(-0.5 * (Math.log2(pace(k) / 122) / 1.2) ** 2)), all = new Float64Array(PACES), rows = [];
  for (let w = 0; w < many; w++) {
    const a = Math.max(0, w * hop - wide / 4), b = Math.min(hits.length, a + wide), like = new Float64Array(most + 1);
    for (let lag = 0; lag <= most; lag++) { let s = 0; for (let i = a; i + lag < b; i++) s += hits[i] * hits[i + lag]; like[lag] = s / Math.max(FPS, b - a - lag); }
    const flat = mean(hits, a, b) ** 2, at = (x) => { const k = Math.floor(x); return Math.max(0, (like[k] + (like[Math.min(most, k + 1)] - like[k]) * (x - k) - flat) / (like[0] - flat + 1e-6)); };
    // (A bar is four beats or three, and it is like the last one: who takes a beat and a half for one finds neither.)
    const row = Float64Array.from({ length: PACES }, (_, k) => { const p = (60 * FPS) / pace(k); return own[k] * (0.6 * at(p / 2) + 1.5 * at(p) + at(2 * p) + 1.2 * Math.max(at(4 * p), at(3 * p))); });
    rows.push(row);
    for (let k = 0; k < PACES; k++) all[k] += row[k] / many;
  }
  let best = Float64Array.from(rows[0], (x, k) => x + all[k]);
  const back = [];
  for (let w = 1; w < many; w++) {
    const next = new Float64Array(PACES), from = new Int16Array(PACES);
    for (let k = 0; k < PACES; k++) {
      let [top, j] = [-Infinity, k];
      for (let i = 0; i < PACES; i++) { const d = Math.abs(i - k), x = best[i] - Math.min(2.5, 0.03 * d * d); if (x > top) { top = x; j = i; } }
      next[k] = top + rows[w][k] + all[k]; from[k] = j;
    }
    back.push(from); best = next;
  }
  let k = best.indexOf(Math.max(...best));
  const way = [k];
  for (let w = back.length - 1; w >= 0; w--) way.unshift(k = back[w][k]);
  const sure = Math.max(...all) / (mean(all) + 1e-9);
  return { at: (i) => { const x = Math.max(0, Math.min(way.length - 1, (i - wide / 4) / hop)), a = Math.floor(x), b = Math.min(way.length - 1, a + 1); return (60 * FPS) / pace(way[a] + (way[b] - way[a]) * (x - a)); }, sure };
}

/** The beats, in looks: as many strokes on them as can be, as even as can be (Ellis 2007). */
function followed(hits, period) {
  const { length } = hits, score = new Float64Array(length), from = new Int32Array(length).fill(-1);
  for (let i = 0; i < length; i++) {
    const p = period(i), a = Math.max(0, Math.round(i - 1.7 * p)), b = Math.round(i - 0.6 * p);
    let [top, j] = [0, -1];
    for (let k = a; k <= b; k++) { const x = score[k] - 90 * Math.log((i - k) / p) ** 2; if (x > top) { top = x; j = k; } }
    score[i] = hits[i] + top; from[i] = j;
  }
  let at = Math.max(0, length - Math.round(1.5 * period(length - 1)));
  for (let i = at; i < length; i++) if (score[i] > score[at]) at = i;
  const beats = [];
  for (let i = at; i >= 0; i = from[i]) beats.unshift(i);
  return beats;
}

/** Where within some hundredths of a second about a sample a stroke begins, and how plain that is. */
function edge(stems, at) {
  const block = 48, many = 84, from = Math.round(at) - (block * many) / 2, parts = [...stems.of.band, ...stems.of.drums], e = new Float64Array(many);
  let [u, v] = [0, 0];
  for (let b = 0; b < many; b++) {
    let s = 0;
    for (let i = from + b * block, end = i + block; i < end; i++) {
      if (i < 0 || i >= stems.length) continue;
      let [x, y] = [0, 0];
      for (const { l, r, g } of parts) { x += l[i] * g; y += r[i] * g; }
      // (What is high counts for more: a kick's click is where it is, and its boom comes after.)
      const z = x + y; s += (z - u) ** 2 * 3 + z * z * 0.2; u = z;
    }
    e[b] = s / block; v = Math.max(v, e[b]);
  }
  if (v < 1e-9) return [at, 0];
  let [best, where] = [0, 0];
  for (let b = 4; b < many; b++) { const was = (e[b - 1] + e[b - 2] + e[b - 3] + e[b - 4]) / 4, x = Math.log((e[b] + 0.003 * v) / (was + 0.003 * v)) * Math.sqrt(e[b] / v) * (1 - 0.6 * Math.abs(b / many - 0.5)); if (x > best) { best = x; where = b; } }
  return [from + where * block, best];
}

/** Beats as samples: each where the strokes near it say the beat is, for one stroke may be late and the beat is not. */
function evened(rough, stems) {
  const found = rough.map((i) => edge(stems, i * HOP)), { length } = rough;
  return Float64Array.from({ length }, (_, i) => {
    const a = Math.max(0, i - 6), b = Math.min(length - 1, i + 6);
    let [slope, base] = [0, rough[i] * HOP];
    for (let round = 0; round < 4; round++) {
      let [w, x, y, xx, xy] = [0, 0, 0, 0, 0];
      for (let k = a; k <= b; k++) {
        const off = round ? (found[k][0] - base - slope * (k - i)) / (0.012 * RATE) : 0, much = (found[k][1] + 0.02) / (1 + off * off) / (1 + Math.abs(k - i) / 6);
        w += much; x += much * (k - i); y += much * found[k][0]; xx += much * (k - i) ** 2; xy += much * (k - i) * found[k][0];
      }
      const d = w * xx - x * x;
      if (Math.abs(d) < 1e-9) break;
      slope = (w * xy - x * y) / d; base = (y - slope * x) / w;
    }
    return base;
  });
}

/** What each beat is like: new notes, a kick, a snare, and how loud. */
function felt(beats, looks, chords) {
  const of = (x, i, k = 2) => { const at = Math.round(i / HOP); let top = 0; for (let j = Math.max(0, at - k); j <= Math.min(x.length - 1, at + k); j++) top = Math.max(top, x[j]); return top; };
  const between = (a, b) => { const v = new Float64Array(FINE), from = Math.max(0, Math.floor((a * SLOW) / RATE)), to = Math.min(chords.count, Math.ceil((b * SLOW) / RATE)); for (let t = from; t < to; t++) for (let k = 0; k < FINE; k++) v[k] += chords.notes[t * FINE + k] + 1.5 * chords.lows[t * FINE + k]; return v; };
  const apart = (a, b) => { let [xy, xx, yy] = [0, 0, 0]; for (let k = 0; k < FINE; k++) { xy += a[k] * b[k]; xx += a[k] * a[k]; yy += b[k] * b[k]; } return xx && yy ? 1 - xy / Math.sqrt(xx * yy) : 0; };
  return beats.map((f, i) => {
    const long = (beats[i + 1] ?? f + 24000) - f;
    return { turn: apart(between(f - 2 * long, f), between(f, f + 2 * long)), kick: of(looks.drums.low, f) + 0.5 * of(looks.bed.low, f), snare: of(looks.drums.mid, f), new: of(looks.bed.fresh, f) };
  });
}

/** How many beats go into a bar, and which beats are ones: `{ meter, ones }`. */
function barred(all) {
  const even = (name) => { const x = all.map((b) => b[name]), m = mean(x), s = spread(x) || 1; return x.map((y) => Math.max(-2.5, Math.min(2.5, (y - m) / s))); };
  const rows = ["turn", "kick", "snare", "new"].map(even), again = (k) => rows.reduce((sum, x) => { let s = 0; for (let i = 0; i + k < x.length; i++) s += x[i] * x[i + k]; return sum + s / Math.max(8, x.length - k); }, 0);
  // (In four what is alike comes back after four and eight, in three after three, six and nine.)
  const three = (again(3) + again(6) + again(9)) / 3, four = (again(4) + again(8) + again(2)) / 3, meter = all.length > 24 && three > four + 0.12 && again(3) > again(4) + 0.1 ? 3 : 4;
  const [turn, kick, snare, fresh] = rows, one = turn.map((x, i) => 1.2 * x + 0.5 * kick[i] - 0.45 * snare[i] + 0.3 * fresh[i]);
  let best = new Float64Array(meter);
  const back = [];
  for (let i = 0; i < one.length; i++) {
    const next = new Float64Array(meter), from = new Int8Array(meter);
    for (let p = 0; p < meter; p++) {
      const usual = (p + meter - 1) % meter;
      let [top, j] = [best[usual], usual];
      for (let q = 0; q < meter; q++) if (best[q] - 9 > top) { top = best[q] - 9; j = q; }
      next[p] = top + (p === 0 ? one[i] : 0); from[p] = j;
    }
    back.push(from); best = next;
  }
  let p = best.indexOf(Math.max(...best));
  const ones = [];
  for (let i = one.length - 1; i >= 0; i--) { if (p === 0) ones.unshift(i); p = back[i][p]; }
  return { meter, ones };
}

/** `{ beats, bpm, meter, ones, sure }`: beats as samples of the song, from its beginning to its end, and which of them begin bars. A generator. */
export function* counted(stems, looks, chords) {
  const hits = strokes(looks), { at, sure } = paces(hits);
  yield 0.3;
  let rough = followed(hits, at);
  // (One that is found is not a beat, and neither are two.)
  if (rough.length < 4) { const p = at(0); rough = Array.from({ length: Math.max(4, Math.floor(looks.count / p)) }, (_, i) => Math.round(i * p)); }
  yield 0.5;
  // Between the beats there may be more than on them: then those are the beats.
  const strong = (i) => { const k = Math.round(i), top = (x) => Math.max(x[k - 1] ?? 0, x[k] ?? 0, x[k + 1] ?? 0); return top(hits) + 0.15 * (top(looks.drums.low) + top(looks.bed.low)); };
  const moved = (by) => rough.slice(1).map((x, i) => rough[i] + (x - rough[i]) * by), [on, ...off] = [0, 0.5, 0.25, 0.75].map((by) => mean(moved(by).map(strong))), best = Math.max(...off);
  if (best > 1.2 * on) rough = moved([0.5, 0.25, 0.75][off.indexOf(best)]).map(Math.round);
  let beats = [...evened(rough, stems)];
  yield 0.8;
  // On to both ends of the song.
  const first = middle(beats.slice(1, 9).map((x, i) => x - beats[i])) || RATE / 2, last = middle(beats.slice(-8).map((x, i, all) => (i ? x - all[i - 1] : first)).slice(1)) || first;
  while (beats[0] > 0.6 * first) beats.unshift(beats[0] - first);
  while (beats.at(-1) < stems.length + last) beats.push(beats.at(-1) + last);
  // (Beats never go back, whatever was found.)
  for (let i = 1; i < beats.length; i++) if (beats[i] < beats[i - 1] + 0.12 * RATE) beats[i] = beats[i - 1] + 0.12 * RATE;
  const steps = middle(beats.slice(1).map((x, i) => x - beats[i])), { meter, ones } = barred(felt(beats, looks, chords));
  return { beats: Float64Array.from(beats), bpm: (60 * RATE) / steps, meter, ones, sure };
}
