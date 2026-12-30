// What a track is made of, for whoever takes it apart: which few bars are its hook, what
// answers them, what is unlike them, and where it holds its breath. Places are its own beats.

import { like } from "./listen.js";

const mean = (all) => (all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0);
/** Where each stands among all: 0 for the least, 1 for the most. */
const ranked = (all) => { const s = [...all].sort((a, b) => a - b); return all.map((x) => (s.length > 1 ? (s.indexOf(x) + s.lastIndexOf(x)) / 2 / (s.length - 1) : 0.5)); };

/** What one bar sounds like: its notes beat by beat, and where in it something is struck. */
function portrait(heard, bar) {
  const v = new Float32Array(64);
  for (let b = 0; b < 4; b++) {
    const c = heard.of("chroma", heard.within(4 * bar + b)), sum = Math.hypot(...c) || 1;
    for (let i = 0; i < 12; i++) v[12 * b + i] = c[i] / sum;
    for (let q = 0; q < 4; q++) v[48 + 4 * b + q] = 0.3 * Math.min(2, heard.struck[heard.cell(heard.within(4 * bar + b + q / 4))]);
  }
  return v;
}

/**
 * Its phrases, each `long` of its bars: `{ bar, beat, power, notes, said, busy, hook }`. `said` is how
 * often something much like it comes again, `power` and `notes` how loud and how tuneful it is among the
 * others, `busy` how many strokes it has to a beat. `kin(a, b)` is how alike two of them are.
 */
export function phrasesOf(heard, long) {
  const { bars } = heard, faces = Array.from({ length: bars }, (_, b) => portrait(heard, b)), many = bars >= 2 * long ? bars - long + 1 : bars;
  const alike = faces.map((a) => faces.map((b) => like(a, b)));
  const kin = (a, b) => mean(Array.from({ length: long }, (_, k) => alike[(a.bar + k) % bars][(b.bar + k) % bars]));
  const all = Array.from({ length: many }, (_, bar) => {
    const cells = Array.from({ length: 16 * long }, (_, i) => heard.cell(heard.within(4 * bar + i / 4)));
    return { bar, beat: 4 * bar, loud: Math.sqrt(mean(cells.map((c) => heard.loud[c] ** 2))), pure: mean(Array.from({ length: 4 * long }, (_, i) => heard.of("pure", heard.within(4 * bar + i)))), busy: cells.filter((c) => heard.struck[c] > 0.8).length / (4 * long) };
  });
  const others = all.map((p) => all.filter((o) => Math.abs(o.bar - p.bar) >= long).map((o) => kin(p, o)).sort((a, b) => b - a).slice(0, 3));
  const said = ranked(others.map(mean)), power = ranked(all.map((p) => p.loud)), notes = ranked(all.map((p) => p.pure));
  all.forEach((p, i) => Object.assign(p, { said: said[i], power: power[i], notes: notes[i], hook: 0.4 * said[i] + 0.3 * power[i] + 0.3 * notes[i] + (p.bar % long ? 0 : 0.06) + (p.bar % 4 ? 0 : 0.04) - (p.loud < 0.02 ? 1 : 0) }));
  return { all, kin };
}

/** One of the best by `good`; the further it may be from the best (`loose`), the more there are. */
const oneOf = (rand, all, good, loose) => { const top = Math.max(...all.map(good)); return rand.pick(all.filter((p) => good(p) >= top - loose)); };

/**
 * The parts a remix gives its phrases: `hook` and the `reply` that follows it, `other` that is not like
 * either, `still`, where it is quiet and has notes, and `tour`, some from its beginning to its end.
 */
export function cast(rand, { all, kin }, long, bars, first) {
  const loose = first ? 0 : 0.14, hook = oneOf(rand, all, (p) => p.hook, loose);
  const after = all.find((p) => p.bar === hook.bar + long), reply = after && after.loud > 0.4 * hook.loud ? after : hook;
  const other = oneOf(rand, all, (p) => p.hook + 0.9 * (1 - kin(p, hook)) + 0.3 * Math.min(1, Math.abs(p.bar - hook.bar) / bars), loose);
  const audible = all.filter((p) => p.loud > 0.12 * hook.loud), still = oneOf(rand, audible.length ? audible : all, (p) => 0.6 * p.notes - 0.7 * p.power - 0.3 * p.busy, loose);
  const tour = Array.from({ length: Math.min(6, all.length) }, (_, i, { length }) => { const a = Math.floor((i * all.length) / length), z = Math.floor(((i + 1) * all.length) / length); return oneOf(rand, all.slice(a, Math.max(a + 1, z)), (p) => p.hook, loose); });
  return { hook, reply, other, still, tour };
}
