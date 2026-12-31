// An instrument out of one held vowel or one chord: the stretch of it that is likest itself goes round for as long as a note is long, and is read faster or slower for every
// other note. So the singer can be made to sing what he never sang.

import { clamp } from "../players/dsp.js";
import { RATE } from "../net/file.js";

/** The two places in a sound between which it can go round unheard, `[from, to, over]` (samples in it), or null. */
export function rounds(stems, a) {
  const n = Math.min(a.n, RATE), [l, r] = stems.cut(a.part, a.at, n), x = Float32Array.from(l, (y, i) => y + r[i]), from = Math.round(clamp(0.3 * n, 0.04 * RATE, 0.12 * RATE)), wide = Math.round(0.02 * RATE), end = n - Math.round(0.02 * RATE);
  // (Whole turns of its note, so that many lie between the two places that it does not buzz.)
  const least = Math.round(0.07 * RATE), most = Math.min(Math.round(0.42 * RATE), end - from);
  if (most < least + 64 || from < wide) return null;
  let own = 0;
  for (let i = 0; i < wide; i += 2) own += x[from - wide + i] ** 2;
  if (own < 1e-7) return null;
  const like = (d, step) => { let [xy, yy] = [0, 0]; for (let i = 0; i < wide; i += step) { const p = x[from - wide + i], q = x[from - wide + i + d]; xy += p * q; yy += q * q; } return yy > 0 ? (xy / Math.sqrt(own * yy)) * (step === 2 ? 1 : Math.sqrt(step / 2)) : 0; };
  let [best, at] = [-1, 0];
  for (let d = most; d >= least; d -= 3) { const y = like(d, 6); if (y > best) { best = y; at = d; } }
  let fine = -1;
  for (let d = at - 3, k = at; d <= k + 3; d++) { const y = like(d, 2); if (y > fine) { fine = y; at = d; } }
  return { loop: [from, from + at, wide], like: fine };
}

/** The atoms that would do, the best first, each with its loop: held long on one note, loud, and like itself. */
export function singers(heard, rand, { ban, favour }, kinds = ["vowel"]) {
  const { atoms, stems, looks } = heard;
  const all = atoms.filter((a) => kinds.includes(a.kind) && !ban.has(a.id) && a.midi !== null && a.n > 0.16 * RATE).map((a) => ({ a, good: 1.5 * a.held + 0.6 * clamp(a.n / RATE, 0, 0.8) + 0.04 * a.loud + 0.9 * rand() + (favour.has(a.id) ? 5 : 0) })).sort((x, y) => y.good - x.good).slice(0, 14), out = [];
  for (const { a } of all) { const found = rounds(stems, a); if (found && found.like > 0.6) out.push({ a, ...found }); if (out.length > 3) break; }
  return out;
}

/** One note of such an instrument as an event: `midi` in the song's own tuning, `speed` how fast the whole song is read. */
export function sings({ a, loop }, midi, f, n, speed, more = {}) {
  const rate = speed * 2 ** ((midi - a.midi) / 12);
  return { f, n, src: a.part, at: a.at, rate, loop: [a.at + loop[0], a.at + loop[1], loop[2]], into: 120, edge: Math.min(n >> 1, 2400), atoms: [a.id], ...more };
}

/** What a bass can be made of, out of an atom on a note of so many Hz: how strong each of its first `many` partials is where it begins and where it is going. */
export function partials(stems, a, hz, many = 24) {
  const [l, r] = stems.cut(a.part, a.at, a.n), x = Float32Array.from(l, (y, i) => y + r[i]), f = hz / RATE, long = Math.min(x.length, Math.round(Math.max(6 / f, 2400)));
  const at = (from) => {
    const out = new Float64Array(many + 1);
    for (let k = 1; k <= many && k * f < 0.4; k++) { let [re, im] = [0, 0]; for (let i = 0; i < long && from + i < x.length; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / long), t = 2 * Math.PI * k * f * i; re += w * x[from + i] * Math.cos(t); im -= w * x[from + i] * Math.sin(t); } out[k] = Math.hypot(re, im); }
    const top = Math.max(...out) || 1;
    return out.map((y) => y / top);
  };
  return [at(Math.min(x.length - long, 1200)), at(Math.max(0, x.length - long))];
}
