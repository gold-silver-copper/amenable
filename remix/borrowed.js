// What a breakcore remix takes from its neighbours, as Lantern knows them. From dubstep a growl,
// in half time: it talks, barks, tears, rolls, and sings what the track sings. From
// trap an 808 that slides and falls, and hats that roll. From witch house a tape that is copied from
// its copy, until the damage is the music. Time is in sixteenths; pitches are semitones over the note a bar stands on.

import { best } from "./breaks.js";

const evenly = (n, f) => Array.from({ length: n }, (_, i) => f(i));

// ---- Dubstep: who growls, and what he says ----

/** Mouths that go together: who speaks, and who answers him. */
export const MOUTHS = [["growl", "yoi"], ["tear", "talk"], ["bark", "wub"], ["grind", "growl"], ["metal", "horn"], ["yoi", "tear"], ["wub", "grind"], ["talk", "bark"]];
/** What a gesture of a mouth is, from the beginning of a note to its end. */
const goes = (...points) => ({ points, from: 0, to: 1 });
/** A note that is held: its mouth turns `wob` times a beat, and it is torn harder and harder. */
const held = (at, len, wob, more = {}) => ({ at, len, up: 0, m: 0, wob, tone: "round", how: { grit: goes(0, 0.7) }, ...more });
/** One that is bitten off, open only for its first moment. */
const bite = (at, len, more = {}) => ({ at, len, up: 0, m: 0, wob: 4 / len, tone: "fall", how: { grit: goes(0.5, 0.2) }, ...more });
/** One that is wound up: its mouth goes faster and faster, it opens, and its voice goes up. */
const wound = (at, len, more = {}) => ({ at, len, up: 0, m: 0, wob: 2, tone: "round", how: { turn: goes(-1, 1), grit: goes(0, 1), open: goes(0, 0.5) }, bend: 12, ...more });
/** One that falls down a hole. */
const falls = (at, len, more = {}) => ({ at, len, up: 0, m: 0, wob: 1.5, tone: "blink", how: { turn: goes(0.4, -1), grit: goes(0.8, 0.2) }, bend: -12, ...more });

/**
 * Four bars of growling in half time, the snare on the ninth sixteenth of a bar. (At 175 a mouth that turns
 * three times a beat does so nine times a second, and faster than that is a buzz: so they are slow.) Bars two and four end
 * otherwise than one and three, and the last beat of all is free. `leap(...wanted)` gives one of those semitones that is in the key,
 * `tune` the track's own notes, one a beat.
 */
export const GROWLS = {
  // One speaks up to the snare, the other answers after it.
  talks(rand, { leap }) {
    const said = rand.pick([[held, 0, 6], [bite, 6, 1.6]], [[bite, 0, 2.6], [bite, 3, 2.6], [bite, 6, 1.6]], [[held, 0, 4], [bite, 4, 1], [bite, 5, 1], [bite, 6, 1.7]], [[bite, 0, 1.4], [held, 2, 5.6]]);
    const answer = rand.pick([[held, 9, 6.6]], [[bite, 10, 1.6], [bite, 12, 1.6], [bite, 14, 1.6]], [[bite, 9, 1], [bite, 10, 1], [held, 11, 4.6]]), wob = rand.pick(1, 1.5, 2), high = leap(12, 7);
    const say = (cell, bar, more) => cell.map(([what, at, len]) => (what === held ? held(16 * bar + at, len, wob, more) : bite(16 * bar + at, len, more)));
    return [...say(said, 0, {}), ...say(answer, 0, { m: 1 }), ...say(said, 1, {}), falls(25, 6.6, { m: 1, up: high }), ...say(said, 2, { up: leap(3, 4, 5, 7) }), ...say(answer, 2, { m: 1, up: high }), wound(48, 11.6, { m: rand.int(0, 1) })];
  },
  // The same bark in threes until it is funny, and then until it is not.
  barks(rand, { leap }) {
    const third = 8 / 3, on = rand.pick([0, 1, 2, 4, 5], [0, 1, 2, 5], [0, 2, 4, 5], [0, 1, 4, 5]), low = leap(-5, -2, 3), one = (bar, more = {}) => on.map((k, i) => bite(16 * bar + k * third, third * 0.82, { up: i === on.length - 1 ? low : 0, ...more }));
    return [...one(0), ...one(1).slice(0, -1), bite(16 + 5 * third, 2.2, { up: 12, m: 1 }), ...one(2), ...one(3, { m: 1 }).filter((e) => e.at < 58)];
  },
  // One long tear, a hole where the snare is, and another from over it.
  tears(rand, { leap }) {
    const wob = rand.pick(2, 3), high = leap(12, 10, 7);
    return [held(0, 7.4, wob, { tone: "blink", how: { grit: goes(0.3, 1) } }), falls(9, 6.4, { m: 1, up: high }), held(16, 7.4, wob, { tone: "rise", up: leap(-2, 3, 5) }), bite(25, 1.2, { m: 1 }), bite(27, 1.2, { m: 1 }), bite(29, 2.6, { m: 1, up: high }),
      held(32, 7.4, wob, { tone: "blink", how: { grit: goes(0.3, 1), turn: goes(-0.6, 0.6) } }), falls(41, 6.4, { m: 1, up: high }), wound(48, 7.4), bite(57, 2.4, { m: 1, up: 12 })];
  },
  // It never stops: one breath a bar, each at another pace, and slid into the next.
  rolls(rand, { leap }) {
    const paces = rand.pick([1, 1.5, 3, 2], [1.5, 1, 2, 3], [2, 0.75, 1.5, 3]), ups = [0, leap(3, -2, 5), 0, leap(-5, 7, 5)];
    return paces.map((wob, b) => held(16 * b, b < 3 ? 16 : 11.6, wob, { up: ups[b], slide: b < 3, how: { grit: goes(0.1, 0.6), open: goes(-0.3, 0.4), ...(b === 3 && { turn: goes(0, 1) }) } }));
  },
  // It has listened, and sings the track's own tune, as well as something like it can.
  sings(rand, { tune }) {
    const out = [];
    for (let b = 0; b < 15; b++) { const last = out.at(-1), up = tune[b]; if (last && last.up === up && last.len < 8 && b % 4 && b % 4 !== 2) last.len += 4; else out.push(held(4 * b, 4, 2, { up, slide: true, m: b < 8 ? 0 : 1 })); }
    // (Who goes on into another mouth is let go.)
    return out.map((e, i) => { const next = out[i + 1]; return next?.m === e.m ? { ...e, wob: e.len > 4 ? 1.5 : 1 } : { ...e, slide: false, len: e.len - 0.4, wob: 3 }; });
  },
};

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
