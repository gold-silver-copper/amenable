// The song in pieces: each syllable, each stroke of a drum, each pluck, chord, breath, noise and tail, from the sample it begins at to where it is
// over, and what it is like.

import { RATE } from "../net/file.js";
import { BANDS, FPS, HOP, NOTHING, PARTS } from "./frames.js";
import { middle } from "./beat.js";

/** What an atom can be. */
export const KINDS = ["syllable", "vowel", "breath", "kick", "snare", "hat", "tom", "crash", "note", "chord", "low", "noise", "tail"];
/** The most that are kept: of a long song the loudest. */
const MOST = 6000;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const power = (dB) => (dB <= NOTHING ? 0 : 10 ** (dB / 10));

/** What is new at a look must stand this far over its neighbourhood, as parts of the usual; and samples between two. */
const ASKS = { voice: [0.9, 0.085], drums: [0.7, 0.05], bed: [1, 0.08] };

/** The looks at which something begins in a stem. */
function begun(o, [much, apart], sung) {
  const { fresh, level, midi, sure } = o, { length } = fresh, wide = 12, sums = new Float64Array(length + 1), heard = [];
  for (let i = 0; i < length; i++) { sums[i + 1] = sums[i] + fresh[i]; if (level[i] > -62) heard.push(fresh[i]); }
  if (heard.length < 8) return [];
  const usual = heard.reduce((a, b) => a + b, 0) / heard.length || 1, out = [], gap = Math.round(apart * FPS);
  const take = (i, plain) => { if (!out.length || i - out.at(-1).i >= gap) out.push({ i, plain }); else if (plain > out.at(-1).plain) out[out.length - 1] = { i, plain }; };
  for (let i = 1; i < length - 1; i++) {
    if (Math.max(level[i], level[i + 2] ?? NOTHING, level[i + 4] ?? NOTHING) < -52) continue;
    const a = Math.max(0, i - wide), b = Math.min(length, i + wide + 1), over = fresh[i] - (sums[b] - sums[a]) / (b - a);
    if (fresh[i] >= fresh[i - 1] && fresh[i] > fresh[i + 1] && over > much * usual) take(i, over / usual);
    // A singer goes from note to note without a stroke, and dips between two words.
    else if (sung && i > 6 && i + 6 < length) {
      const was = (midi[i - 4] + midi[i - 5] + midi[i - 3]) / 3, is = (midi[i + 4] + midi[i + 5] + midi[i + 3]) / 3, sane = sure[i - 4] > 0.6 && sure[i + 4] > 0.6 && Math.abs(midi[i - 3] - midi[i - 5]) < 0.5 && Math.abs(midi[i + 3] - midi[i + 5]) < 0.5;
      if (sane && Math.abs(is - was) > 0.8 && Math.abs(is - was) < 9) take(i, 0.2 + 0.05 * Math.abs(is - was));
      else if (level[i] < level[i - 5] - 5 && level[i] < level[i + 5] - 5 && level[i] <= level[i - 1] && level[i] < level[i + 1]) take(i, 0.5);
    }
  }
  return out;
}

/** The sample at which a stroke begins that a look saw somewhere near it, and how hard it is struck, 0 to 1. */
function exact(stems, part, at) {
  const block = 48, many = 80, from = at - 50 * block, e = new Float64Array(many), from_ = stems.of[part];
  let top = 0, u = 0;
  for (let b = 0; b < many; b++) {
    let s = 0;
    for (let i = Math.max(0, from + b * block), end = Math.min(stems.length, from + (b + 1) * block); i < end; i++) { let x = 0; for (const { l, r, g } of from_) x += (l[i] + r[i]) * g; s += (x - u) ** 2 * 2 + x * x * 0.3; u = x; }
    e[b] = s / block; top = Math.max(top, e[b]);
  }
  if (top < 1e-9) return [Math.max(0, at), 0];
  let [best, where] = [0, 50];
  for (let b = 3; b < many; b++) { const x = Math.log((e[b] + 0.004 * top) / ((e[b - 1] + e[b - 2] + e[b - 3]) / 3 + 0.004 * top)) * Math.sqrt(e[b] / top); if (x > best) { best = x; where = b; } }
  // (A little before it, so that nothing of it is cut off.)
  return [Math.max(0, from + where * block - 48), clamp(best / 3, 0, 1)];
}

/** All atoms of a song, in the order in which they sound. `keys` is what `keyed` gave. */
export function* cut(stems, looks, beats, keys) {
  const all = [];
  for (const [p, part] of PARTS.entries()) {
    const o = looks[part], starts = begun(o, ASKS[part], part === "voice"), loud = o.level.reduce((a, x) => Math.max(a, x), NOTHING);
    for (let k = 0; k < starts.length; k++) {
      const { i, plain } = starts[k], next = starts[k + 1]?.i ?? looks.count, [at, struck] = exact(stems, part, i * HOP);
      // It is over where the next begins, or where it has all but gone.
      let [top, end] = [NOTHING, i];
      const most = Math.min(next, i + 3 * FPS);
      for (; end < most; end++) { const x = o.level[end]; top = Math.max(top, x); if (end > i + 4 && (x < top - 32 || x < -58)) break; }
      if (top < Math.max(-52, loud - 42)) continue;
      const until = end >= next && starts[k + 1] ? Math.max(at + 1200, exactly(starts[k + 1], stems, part) - 24) : Math.min(stems.length, end * HOP), long = until - at;
      if (long < 0.025 * RATE) continue;
      if (part === "bed" && long > 1.3 * RATE) {
        // What goes on ringing is an atom of its own.
        const half = Math.round(at + 0.7 * RATE), first = told(part, at, half - at, i, struck, plain), rest = told(part, half, until - half, Math.round(half / HOP), 0, 0);
        if (first) all.push(first);
        if (rest) all.push({ ...rest, kind: rest.kind === "noise" ? "noise" : "tail" });
      } else { const a = told(part, at, long, i, struck, plain); if (a) all.push(a); }
      if (!(k & 63)) yield (p + k / starts.length) / 3;
    }
  }
  function told(part, at, n, look, struck, plain) {
    const o = looks[part], from = Math.max(0, Math.min(looks.count - 1, Math.round(at / HOP) + 1)), to = Math.max(from + 1, Math.min(looks.count, Math.floor((at + n) / HOP)));
    const bands = new Float64Array(BANDS), first = new Float64Array(BANDS), last = new Float64Array(BANDS), notes = [];
    let loud = NOTHING, early = 0, late = 0;
    for (let t = from; t < to; t++) {
      loud = Math.max(loud, o.level[t]);
      for (let b = 0; b < BANDS; b++) { const e = power(o.bands[t * BANDS + b]); bands[b] += e / (to - from); if (t < from + 5) first[b] += e / Math.min(5, to - from); if (t >= to - 5) last[b] += e / Math.min(5, to - from); }
      if (t < from + (to - from) / 2) early += power(o.level[t]); else late += power(o.level[t]);
      if (o.sure[t] > 0.62 && o.level[t] > loud - 14) notes.push(o.midi[t]);
    }
    const sum = bands.reduce((a, b) => a + b, 0);
    if (!(sum > 0)) return null;
    const midi = notes.length ? middle(notes) : null, near = notes.filter((m) => Math.abs(m - midi) < 0.6).length, held = near / (to - from), long = n / RATE;
    // Where it is in the spectrum, in octaves over 40 Hz; and how evenly it is spread over it.
    let [bright, flat] = [0, 0];
    for (let b = 0; b < BANDS; b++) { const q = bands[b] / sum; bright += q * [0.5, 1.7, 2.9, 4.1, 5.2, 6.3, 7.3, 8.2][b]; if (q > 1e-6) flat -= (q * Math.log(q)) / Math.log(BANDS); }
    const [a, b, c, d, e, f, g, h] = first.map((x) => x / (first.reduce((s, y) => s + y, 0) || 1)), pitched = midi !== null && held > 0.3;
    let kind;
    if (part === "voice") kind = pitched ? (long > 0.26 && held > 0.55 ? "vowel" : "syllable") : b + c + d > 0.55 ? "syllable" : loud < -26 || struck < 0.3 ? "breath" : "syllable";
    else if (part === "drums") kind = a + b > 0.62 ? (b > 2.2 * a && c > 0.12 ? "tom" : "kick") : g + h + 0.6 * f > 0.72 ? (long > 0.5 ? "crash" : "hat") : e + f + g + h > 0.16 ? "snare" : "tom";
    else kind = a + b > 0.8 ? "low" : flat > 0.86 && !pitched ? "noise" : pitched && held > 0.5 ? "note" : struck < 0.12 && early > 3 * late && long > 0.4 ? "tail" : "chord";
    const own = midi === null || !pitched ? null : midi - keys.tuning;
    return { kind, part, at: Math.round(at), n: Math.round(n), midi: own, held, bright, flat, struck, plain, loud, fades: early > 0 ? clamp(1 - late / early, -1, 1) : 0, bands: Float32Array.from(bands, (x) => 10 * Math.log10(x / sum + 1e-5)), first: Float32Array.from(first, (x) => 10 * Math.log10(x + 1e-9)), last: Float32Array.from(last, (x) => 10 * Math.log10(x + 1e-9)) };
  }
  let kept = all;
  if (all.length > MOST) { const least = all.map((a) => a.loud).sort((a, b) => b - a)[MOST - 1]; kept = all.filter((a) => a.loud >= least).slice(0, MOST); }
  kept.sort((a, b) => a.at - b.at || PARTS.indexOf(a.part) - PARTS.indexOf(b.part));
  // Its number, the beat it came from, and its phrase: a breath of a third of a second ends one.
  let [b, phrase, ends] = [0, 0, -1];
  kept.forEach((a, id) => {
    while (b + 1 < beats.length - 1 && beats[b + 1] <= a.at + 480) b++;
    a.id = id; a.beat = b + clamp((a.at - beats[b]) / (beats[b + 1] - beats[b]), 0, 0.999);
    if (a.part === "voice") { if (a.at > ends + 0.33 * RATE) phrase++; ends = a.at + a.n; }
    a.phrase = a.part === "voice" ? phrase : -1;
  });
  return kept;
}
/** (The same edge is asked for twice: as an end and as a beginning.) */
function exactly(start, stems, part) { return (start.exact ??= exact(stems, part, start.i * HOP)[0]); }
