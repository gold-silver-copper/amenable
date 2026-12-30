// The breaks: two bars of sixteenths nobody has played before, written by what makes one move
// to a break, struck on a kit that is worked out and not recorded, and taped. The knife (write.js)
// cuts the tape. What is on it is known stroke by stroke, so whoever cuts knows what he has in hand.

import { Room, Svf, keep, soft } from "../players/dsp.js";
import { Band } from "../players/drums.js";
import { RATE } from "./file.js";

const count = (all, f) => all.filter(f).length, beyond = (x, most) => Math.max(0, x - most);
/** The best by `good` of so many that are made. */
export function best(times, make, good) {
  let top = null, much = -Infinity;
  for (let i = 0; i < times; i++) { const x = make(), y = good(x); if (y > much) { top = x; much = y; } }
  return top;
}

/** What tells the time on a kit, what falls once in two bars, and how fast it is played before it is taped. */
const KITS = {
  break: { time: ["hat", "ride", "bell"], once: ["crash", "open"], bpm: [128, 148] },
  studio: { time: ["hat", "rim", "ride"], once: ["tom", "open", "floor"], bpm: [126, 140] },
  room: { time: ["rim", "hat"], once: ["tom", "open"], bpm: [124, 138] },
  wood: { time: ["ride", "hat"], once: ["open", "floor"], bpm: [126, 140] },
  "tight-heavy": { time: ["hat", "ride"], once: ["floor", "china"], bpm: [136, 152] },
  steel: { time: ["bell", "ride"], once: ["china", "crash"], bpm: [132, 146] },
  cellar: { time: ["hat", "rim"], once: ["china", "tom"], bpm: [124, 136] },
};
/** Which go together: one that rattles, and one that is another room altogether. */
export const PAIRS = [["break", "steel"], ["studio", "cellar"], ["room", "tight-heavy"], ["wood", "steel"], ["break", "cellar"], ["studio", "tight-heavy"]];

/** What makes one move to a break: feet that talk with the hands, off the beat, never on them; and a second bar that is not the first. `leans` is how much the track itself has something low on each sixteenth, 0 to 1: feet that go with it are its own. */
export function funky({ kick, snare, ghost }, leans = []) {
  const all = new Set([...kick, ...snare, ...ghost]), hands = new Set(snare), off = count(kick, (i) => i % 4), struck = [...all].sort((a, b) => a - b);
  const talks = count(kick, (i) => hands.has(i + 1) || hands.has(i + 2) || hands.has(i - 2)), hole = Math.max(...struck.map((x, i) => (struck[i + 1] ?? 32) - x));
  const other = count([...Array(16).keys()], (i) => all.has(i) !== all.has(i + 16) || hands.has(i) !== hands.has(i + 16));
  return (kick.includes(0) ? 0 : -4) - 2 * count(kick, (i) => hands.has(i)) - 2 * count(kick, (i) => kick.includes(i + 1) && kick.includes(i + 2))
    + 0.6 * Math.min(3, talks) - 0.8 * Math.abs(off - 4) - beyond(hole, 5) - 0.4 * Math.abs(all.size - 16) - (other ? 0.5 * beyond(other, 6) : 3)
    + kick.reduce((s, i) => s + 1.6 * ((leans[i] ?? 0) - (leans.length ? 0.25 : 0)), 0);
}

/** A break: its `kit`, the pace it is played at, and its strokes as `{ at, hit, vel }`, `at` in sixteenths. Hands are on two and four, or a little off the second time. */
export function breakbeat(rand, kit, leans = []) {
  const { time, once, bpm } = KITS[kit];
  const { kick, snare, ghost } = best(60, () => {
    const moved = rand.pick(0, 0, 0, 1, 2, -1, -2), snare = [4, 12, 20, 28 + moved];
    const foot = (from, to) => Array.from({ length: to - from }, (_, i) => from + i).filter((i) => rand.chance([0.25, 0.1, 0.4, 0.32][i % 4] + 0.4 * (leans[i] ?? 0)));
    const begun = [0, ...foot(1, 8)], kick = [...begun, ...foot(8, 16), ...begun.map((i) => i + 16), ...foot(24, 32)].filter((i) => !snare.includes(i));
    const ghost = snare.flatMap((s) => [s - 1, s + 1, s + 3, s + 5].filter((i) => i > 0 && i < 32 && !snare.includes(i) && !kick.includes(i) && rand.chance(0.34)));
    return { kick, snare, ghost: [...new Set(ghost)] };
  }, (beat) => funky(beat, leans));
  const every = rand.pick(2, 2, 2, 1, 4), fell = rand.pick(0, 14, 26, 30), ticks = rand.pick(time), falls = rand.pick(once), out = [];
  for (let i = 0; i < 32; i++) {
    if (kick.includes(i)) out.push({ at: i, hit: "kick", vel: i % 16 ? 0.8 : 1 });
    if (snare.includes(i)) out.push({ at: i, hit: "snare", vel: 1 }); else if (ghost.includes(i)) out.push({ at: i, hit: "snare", vel: rand.between(0.26, 0.42) });
    if (i % every === 0) out.push({ at: i, hit: ticks, vel: i % 4 === 0 ? 0.8 : i % 2 ? 0.42 : 0.58 });
    if (i === fell) out.push({ at: i, hit: falls, vel: 0.8 });
  }
  return { kit, bpm: Math.round(rand.between(...bpm)), strokes: out, late: Array.from({ length: 32 }, (_, i) => (i % 2 ? rand.between(0.004, 0.012) : rand.between(0, 0.002))), worn: rand.between(0.3, 0.9), room: rand.between(0.15, 0.35) };
}

/** Samples past its end a tape has of its beginning: a cut from its last beat may run at twice the pace. */
const OVER = 36000;
/** That break on a tape: two sides, and how many samples a sixteenth of it is. It is played round twice and the second is kept: what rings at its end rings at its beginning. */
export function* taped({ kit, bpm, strokes, late, worn, room }) {
  const step = (60 / bpm / 4) * RATE, len = Math.round(32 * step), band = new Band(kit, RATE), small = new Room(RATE, 0.42, 0.35, 0.34);
  const all = [0, 1].flatMap((k) => strokes.map((e) => ({ ...e, n: Math.round(step), f: Math.round(k * len + e.at * step + late[e.at] * RATE) }))).sort((a, b) => a.f - b.f);
  const [L, R, wl, wr] = [0, 1, 2, 3].map(() => new Float32Array(2 * len));
  let at = 0;
  for (const e of all) { if (e.f > at) { band.run(L, R, at, e.f); at = e.f; yield at / (2 * len); } band.note(e); }
  band.run(L, R, at, 2 * len);
  small.run(L, R, wl, wr, 0, 2 * len);
  const tops = [0, 1].map(() => new Svf(RATE, 17000 - 7000 * worn, 0.7)), fall = keep(0.09, RATE), rise = keep(0.002, RATE);
  let level = 0, e = 0;
  // Through a tired compressor, which brings the ghosts and the room up to the strokes.
  for (let i = 0; i < 2 * len; i++) {
    const a = L[i] + wl[i] * room, b = R[i] + wr[i] * room, x = Math.max(Math.abs(a), Math.abs(b));
    level = x + (level - x) * (x > level ? rise : fall);
    const g = (1.5 + worn) / (0.35 + level * (0.9 + worn));
    L[i] = tops[0].run(soft(a * g)); R[i] = tops[1].run(soft(b * g));
    if (i >= len) e += (L[i] ** 2 + R[i] ** 2) / 2;
  }
  // (Every tape as loud as every other.)
  const gain = 0.16 / Math.sqrt(e / len || 1);
  return { step, sides: [L, R].map((x) => { const y = new Float32Array(len + OVER); y.set(x.subarray(len)); y.set(x.subarray(len, len + OVER), len); for (let i = 0; i < y.length; i++) y[i] *= gain; return y; }) };
}
