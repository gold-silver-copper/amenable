// What a breakcore remix takes from its neighbours, as Lantern knows them. From dubstep a growl that
// speaks: words of two beats that fall apart by a grammar, and are asked, told, bitten and wound up. From
// trap an 808 that slides and falls, and hats that roll. From witch house a tape that is copied from
// its copy, until the damage is the music. Time is in sixteenths; pitches are semitones over the note a bar stands on.

import { best } from "./breaks.js";

const evenly = (n, f) => Array.from({ length: n }, (_, i) => f(i));

// ---- Dubstep: who growls, and what he says ----

/** Two mouths that go together, how a word of theirs falls apart (`teeth`, and `threes`: how often into three), how much of it is silence, and how often a beat they turn. */
export const MOUTHS = [
  { name: "brostep", mouths: ["yoi", "growl"], teeth: 0.4, threes: 0.1, air: 0.1, wobs: [2, 3, 4, 6] },
  { name: "brostep", mouths: ["talk", "tear"], teeth: 0.45, threes: 0.1, air: 0.1, wobs: [2, 3, 4, 6] },
  { name: "riddim", mouths: ["bark", "wub"], teeth: 0.5, threes: 0.85, air: 0.1, wobs: [3, 6] },
  { name: "deep", mouths: ["deep", "hollow"], teeth: 0.15, threes: 0.1, air: 0.2, wobs: [1, 1.5, 2, 3] },
  { name: "tearout", mouths: ["grind", "metal"], teeth: 0.8, threes: 0, air: 0.2, wobs: [4, 6, 8] },
  { name: "colour", mouths: ["horn", "yoi"], teeth: 0.25, threes: 0.15, air: 0.05, wobs: [2, 3, 4] },
];
/** How so many sixteenths fall apart: evenly, or in threes. */
const PARTS = { 8: [[4, 4], [6, 2], [2, 6], [3, 3, 2], [2, 4, 2], [3, 5], [5, 3], [1, 3, 4], [2, 3, 3]], 6: [[4, 2], [2, 4], [3, 3]], 4: [[2, 2], [3, 1], [1, 3]], 3: [[2, 1], [1, 2]], 2: [[1, 1]] };
const THIRDS = { 8: [[8 / 3, 8 / 3, 8 / 3], [4, 4]], 4: [[4 / 3, 4 / 3, 4 / 3], [8 / 3, 4 / 3]] };
function spans(rand, long, how, deep = 0) {
  const parts = rand.chance(how.threes) && THIRDS[long] ? THIRDS[long] : PARTS[long];
  return parts && rand.chance(deep ? how.teeth / deep : 0.9) ? rand.pick(parts).flatMap((x) => spans(rand, x, how, deep + 1)) : [long];
}
/** A word of two beats: notes `{ at, len, up, wob, tone }`. What is long wobbles, what is short bites; one note of it leaps, by one of `leaps`. */
export function word(rand, how, leaps = [12, 7]) {
  const many = 2 + rand.int(0, 1) + Math.round(3 * how.teeth * rand());
  const { lengths, silent } = best(12, () => { const lengths = spans(rand, 8, how); return { lengths, silent: lengths.map((_, i) => i > 0 && rand.chance(how.air)) }; }, ({ lengths, silent }) => {
    const heard = lengths.filter((_, i) => !silent[i]);
    return -Math.abs(heard.length - many) - (lengths.join() === [...lengths].reverse().join() ? 1.5 : 0) + 1.5 * Math.min(2, new Set(heard).size) - 2 * silent.filter(Boolean).length + (heard[0] >= 2 ? 0.3 : 0);
  });
  const later = lengths.map((_, i) => i).filter((i) => i && !silent[i]), leap = later.length ? rand.pick(later) : -1;
  let at = 0;
  return lengths.flatMap((len, i) => {
    const from = at;
    at += len;
    if (silent[i]) return [];
    return [{ at: from, len, up: i === leap ? rand.pick(leaps) : 0, ...(len >= 4 ? { wob: rand.pick(how.wobs) } : len >= 2 && rand.chance(0.35) ? { wob: 4 / len, tone: "fall" } : { tone: "bite" }) }];
  });
}
const lastly = (x, f) => x.map((e, i) => (i === x.length - 1 ? f(e) : e));
/** What can be done to a word. */
export const SAYS = {
  // Its voice goes up at the end, and its mouth stays open; or it begins on top and comes down, and that is that.
  asks: (x, rand) => lastly(x, (e) => ({ ...e, tone: "rise", wob: 4 / e.len, bend: rand.pick(5, 7, 12) })),
  tells: (x, rand) => lastly(x.map((e, i) => (i ? e : { ...e, up: 12 })), (e) => ({ ...e, tone: "fall", wob: 4 / e.len, bend: rand.pick(-12, -7, -5) })),
  // Teeth: what was held is bitten off again and again.
  bites: (x, rand) => { const step = rand.pick(2, 3, 4 / 3); return x.flatMap((e) => (e.len < 2 ? [e] : evenly(Math.max(1, Math.floor(e.len / step + 1e-6)), (i) => ({ at: e.at + i * step, len: Math.min(1, step), up: e.up, tone: "bite" })))); },
  hurries: (x) => x.map((e) => (e.wob ? { ...e, wob: Math.min(12, 2 * e.wob) } : e)),
};
/** Four bars, eight words: said, said again, asked; put into the other's mouth; bitten; and told. What matters is in the first three words of every four: over the last there may be an answer. Each note has an `m`, whose it is, so two never sound at once. */
export function sentence(rand, how, leaps) {
  const own = word(rand, how, leaps), other = word(rand, how, leaps), turn = rand.pick("hurries", "bites", "asks"), says = rand.pick(
    [[own, 0], [own, 0], ["asks", 0], [own, 0], [other, 1], ["bites", 1], ["tells", 0], [own, 0]],
    [[own, 0], [other, 1], ["asks", 0], [own, 0], [own, 1], [turn, 1], ["tells", 1], [other, 0]],
    [[own, 0], ["hurries", 0], ["asks", 1], [other, 1], [own, 0], ["bites", 0], ["tells", 0], [other, 1]],
  );
  return says.flatMap(([what, m], i) => (typeof what === "string" ? SAYS[what](own, rand) : what).map((e) => ({ ...e, at: 8 * i + e.at, m })));
}

// ---- Trap: what is low, and what ticks ----

/** A bar of an 808: `{ at, len, up, slide, bend, hard }`. It leaves the clap alone, and stands where nobody speaks (`loud` says how much somebody does, beat by beat). `hard` is the kick's too. */
export function under808(rand, loud = [], { busy = 0.5, slide = 0.4, turns = false } = {}) {
  const steps = best(16, () => [0, ...[2, 3, 4, 6, 7, 10, 11, 12, 14].filter(() => rand.chance(busy * 0.5))],
    (x) => -2 * Math.abs(x.length - 2 - 3 * busy) - x.reduce((s, t) => s + (t ? loud[t >> 2] ?? 0.5 : 0), 0) + (x.includes(6) || x.includes(10) ? 1 : 0) - 2 * x.filter((t, i) => x[i + 1] - t === 1).length);
  return steps.map((at, i) => {
    const len = (steps[i + 1] ?? 16) - at, last = i === steps.length - 1, up = i && rand.chance(last ? 0.7 : 0.35) ? rand.pick(12, 7, 12, -5) : 0;
    // (A note that slides goes on into the next, which is not struck again; the last of a line falls.)
    return { at, len, up, ...(!last && rand.chance(slide) ? { slide: true } : last && turns && len >= 3 ? { bend: rand.pick(-12, -7, -5) } : {}), hard: !i || (!up && rand.chance(0.75)) };
  });
}
/** Four bars of a machine's hats: eighths, holes, and rolls where a line turns over, each leaning up or down. As strokes. */
export function hats(rand, { busy = 0.45 } = {}) {
  const bar = (turns) => evenly(16, (i) => {
    if (i % 2) return rand.chance(busy * 0.5) ? [{ at: i, vel: 0.34 }] : [];
    if (rand.chance((turns && i >= 12 ? 0.6 : 0.1) * (0.5 + busy))) { const n = rand.pick(2, 3, 3, 4, 6), long = n > 4 ? 2 : 1, lean = rand.pick(-7, -4, 5, 9, 0); return evenly(n, (k) => ({ at: i + (k * long) / n, vel: 0.45 + (0.35 * (k + 1)) / n, rate: 2 ** ((lean * k) / n / 12) })); }
    return i % 8 && rand.chance(0.06) ? [] : [{ at: i, vel: i % 8 ? 0.62 : 0.85 }];
  }).flat();
  const [a, b] = [bar(false), bar(true)], open = rand.pick(6, 10, 14);
  return [a, b, a, bar(true)].flatMap((x, k) => [...x.filter((e) => k % 2 === 0 || Math.floor(e.at) !== open).map((e) => ({ ...e, at: 16 * k + e.at, hit: "hat" })), ...(k % 2 ? [{ at: 16 * k + open, hit: "open", vel: 0.6 }] : [])]);
}

// ---- Witch house: what a copy does ----

/** What becomes of a tape. `x` are its beats, sixteen, each `{ place, rev, sinks }` with `place` counted in beats, or nothing where it is silent. Each damage has a first bar or beat, and goes on from there with every copy (`deep`, from 1). */
const WEARS = {
  "a hole widens": (x, at, deep) => x.map((e, b) => (b >= 4 * (at % 4) + 2 && b < 4 * (at % 4) + 2 + Math.min(3, deep) ? null : e)),
  "a bar sticks": (x, at, deep) => { const bar = at % 3, wide = deep > 1 ? 1 : 2; return x.map((e, b) => (b >= 4 * bar && b < 4 * (bar + Math.min(2, deep)) ? x[4 * bar + ((b - 4 * bar) % wide)] : e)); },
  "a note sinks": (x, at, deep) => x.map((e, b) => (e && b === 4 * (at % 4) + 3 ? { ...e, sinks: Math.min(7, 2 * deep) } : e)),
  "a bar is spliced backwards": (x, at) => { const bar = at % 4; return x.map((e, b) => { if (Math.floor(b / 4) !== bar) return e; const o = x[4 * bar + 3 - (b % 4)]; return o && { ...o, rev: !o.rev }; }); },
  "the head jumps": (x, at) => x.map((_, b) => (b < 4 + (at % 8) ? x[b] : x[b + 1] ?? null)),
};
/** So many copies of a phrase, one after another, each made of the last: two damages, taking turns, that never heal. */
export function copied(rand, many) {
  const names = rand.shuffle(Object.keys(WEARS)).slice(0, 3), at = names.map(() => rand.int(0, 11)), out = [evenly(16, (place) => ({ place }))];
  for (let k = 1; k < many; k++) {
    let x = out[0];
    // (From the first again, with each damage as deep as it has come: so a hole is one hole that widens.)
    names.forEach((name, i) => { const deep = Math.floor((k - 1 - i) / 2) + 1; if (deep > 0) x = WEARS[name](x, at[i], deep); });
    out.push(x);
  }
  return out;
}
