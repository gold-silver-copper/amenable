// The drummers: what they play before they are recorded, and how that is cut to pieces and put together again.
//
//   const print = printed(pattern, "break", { bpm: 138 })     two bars on tape
//   const line = chopped(print, 16, rand, { wild: 0.5 })      sixteen bars of it, no two alike
import { join, phrase, rest, tape } from "../music/index.js";
import { q } from "../music/time.js";

const stroke = (at, hit, vel, dur = 1 / 4) => ({ at: q(at), dur: q(dur), hit, vel });
const sum = (all) => all.reduce((a, b) => a + b, 0);
/** One of a table of `[what, how likely]`. */
export function drawn(rand, table) { let x = rand() * sum(table.map(([, w]) => w)); for (const [what, w] of table) if ((x -= w) <= 0) return what; return table.at(-1)[0]; }

/** Two bars of breaks by their sixteenths: `k` kicks, `s` snares, `g` ghosts, `h` hats, `r` rides, `o` open hats, `c` a crash. */
const BREAKS = [
  { k: [0, 2, 10, 11, 16, 18, 26], s: [4, 12, 20, 30], g: [7, 9, 15, 17, 23, 25], r: "even" },
  { k: [0, 2, 6, 10, 13, 16, 18, 22, 26, 29], s: [4, 12, 20, 28, 30], g: [9, 15, 23, 25], h: "even", o: [7, 13] },
  { k: [0, 3, 6, 10, 16, 22, 26, 27], s: [4, 12, 20, 28, 30], g: [7, 14, 23], h: "even", r: "beats" },
  { k: [0, 7, 10, 16, 19, 26], s: [4, 12, 20, 28], g: [2, 6, 9, 15, 18, 22, 25, 31], h: "all" },
  { k: [0, 2, 8, 11, 16, 24, 27], s: [4, 13, 20, 28, 31], g: [6, 10, 15, 22, 26], r: "even", c: [0] },
  { k: [0, 6, 8, 14, 16, 18, 25], s: [4, 12, 20, 28], g: [10, 11, 22, 23, 30, 31], h: "even", o: [2, 18] },
];
/** The same for bars of three. */
const WALTZES = [
  { k: [0, 6, 12, 14, 20], s: [4, 10, 16, 22], g: [3, 9, 15, 19, 21], r: "even" },
  { k: [0, 2, 9, 12, 17], s: [4, 8, 16, 20], g: [6, 11, 14, 18, 23], h: "even", o: [10] },
  { k: [0, 5, 12, 14, 18], s: [6, 10, 15, 21], g: [3, 8, 13, 19, 23], h: "all" },
];
/** A break for this song: one of ours whose feet have learnt the song's own kick. `pattern` is what was heard, sixteen steps a bar, `double` of the band's bars to one of the song's. */
export function broken(rand, { pattern, meter, double }) {
  const steps = 4 * meter, own = rand.pick(meter === 3 ? WALTZES : BREAKS), kicks = new Set(own.k), heard = pattern.kick;
  for (let s = 0; s < 2 * steps; s++) {
    const step = double === 2 ? s / 2 : s % steps, x = Number.isInteger(step) ? heard[step] ?? 0 : 0;
    if (x > 0.62 && !own.s.includes(s)) kicks.add(s);
    if (x < 0.12 && s % 4 && kicks.has(s) && rand.chance(0.4)) kicks.delete(s);
  }
  const at = (list) => (list === "all" ? Array.from({ length: 2 * steps }, (_, i) => i) : list === "even" ? Array.from({ length: steps }, (_, i) => 2 * i) : list === "beats" ? Array.from({ length: 2 * meter }, (_, i) => 4 * i) : list ?? []), all = [];
  for (const s of kicks) all.push(stroke(s / 4, "kick", s % 8 === 0 ? 0.95 : 0.78));
  for (const s of own.s) all.push(stroke(s / 4, "snare", s % 4 === 0 ? 0.95 : 0.8));
  for (const s of own.g) if (!own.s.includes(s)) all.push(stroke(s / 4, "ghost", rand.between(0.28, 0.45)));
  for (const s of at(own.h)) if (!own.o?.includes(s)) all.push(stroke(s / 4, "hat", s % 4 === 0 ? 0.75 : 0.5));
  for (const s of at(own.r)) all.push(stroke(s / 4, "ride", s % 4 === 0 ? 0.8 : 0.55));
  for (const s of own.o ?? []) all.push(stroke(s / 4, "open", 0.7));
  for (const s of own.c ?? []) all.push(stroke(s / 4, "crash", 0.7));
  return phrase(all.sort((a, b) => a.at - b.at), 2 * meter);
}
export const printed = (beat, kit, { bpm, worn = 0.4, room = 0.3 } = {}) => tape(beat, kit, { bpm: Math.round(bpm), worn, room });

/** One piece of a tape: so many beats from beat `from` on, and what is done to it. `times` in its time, `back`, `up` semitones, `climb` semitones over all of them, `slow` times as long. */
export function piece(reel, from, { long = 1 / 2, times = 1, back = false, up = 0, climb = 0, slow = 1, loud = 1, crush = 0 } = {}) {
  const len = q(long), needs = (Number(len) / times) * Math.max(1, 2 ** ((up + Math.max(0, climb)) / 12)), half = Number(reel.len) / 2;
  // (What is sped up uses more of the tape: where that would run out, the same place of the bar before is as good.)
  const start = q(from + needs > reel.len && from >= half && !reel.events[0]?.tape?.take ? from - half : from), whole = Number(start) + Number(len);
  let cut = (whole > reel.len ? reel.loop(Math.ceil(whole / reel.len) * reel.len) : reel).slice(start, start.plus(len.over(slow)));
  if (slow !== 1) cut = cut.slow(slow, 0.05).map((e) => ({ ...e, dur: e.dur.times(slow) })).lasting(len);
  if (back) cut = cut.reverse();
  if (up) cut = cut.pitch(up);
  if (crush) cut = cut.crush(crush);
  if (times === 1) return loud === 1 ? cut : cut.loud(loud);
  const one = cut.take(len.over(times));
  return join(...Array.from({ length: times }, (_, i) => one.pitch((climb * i) / times).loud(loud * (times > 3 ? 0.62 + (0.38 * (i + 1)) / times : 1))));
}

/** Ways of cutting, each a table of how likely what is done to an eighth is: so that two scenes of one song are cut by two hands. */
const HANDS = {
  scissors: [["roll3", 2], ["roll4", 4], ["roll6", 2], ["back", 2], ["swap", 5], ["stay", 2]],
  stairs: [["up", 4], ["down", 3], ["roll4", 2], ["swap", 3], ["stay", 2]],
  mirror: [["back", 6], ["backs", 2], ["swap", 3], ["roll6", 1], ["stay", 2]],
  machine: [["roll8", 4], ["roll6", 3], ["roll4", 3], ["same", 5], ["up", 1]],
  drunk: [["slow", 3], ["swap", 4], ["low", 3], ["roll3", 3], ["back", 1], ["stay", 2]],
  polite: [["roll3", 1], ["swap", 2], ["stay", 6]],
};
export const hands = Object.keys(HANDS);
/**
 * So many bars out of a tape of two. Its first beat stands where it stood, and what is cut keeps its place in the bar as often as not, so that one hears which beat it is; `wild` (0 to 1) is
 * how much of it is cut at all; each fourth bar ends in something else each time.
 */
export function chopped(reel, bars, meter, rand, { wild = 0.5, hand = "scissors", fills = true } = {}) {
  const many = 2 * meter, all = 2 * many, out = [], snares = meter === 3 ? [2, 5, 8, 11] : [2, 6, 10, 14];
  for (let b = 0; b < bars; b++) {
    const four = b % 4 === 3, eight = b % 8 === 7;
    let i = 0;
    while (i < many) {
      const home = (many * (b % 2) + i) % all, left = many - i, calm = i === 0 || (i % 2 === 0 && rand.chance(0.35));
      if (fills && (four || eight) && left === (eight ? 4 : 2)) { out.push(filled(reel, home, left, rand, snares)); break; }
      const what = calm || !rand.chance(0.15 + 0.6 * wild) ? "stay" : drawn(rand, HANDS[hand]), snare = rand.pick(snares);
      if (what === "stay") out.push(piece(reel, home / 2));
      else if (what === "swap") out.push(piece(reel, rand.pick(i % 4 === 2 ? [snare, snare, home] : [0, 1, 10 % all, home ^ 1, 3]) / 2));
      else if (what === "same") out.push(piece(reel, (i % 4 === 2 ? snare : 0) / 2));
      else if (what === "back") out.push(piece(reel, home / 2, { back: true }));
      else if (what === "low") out.push(piece(reel, home / 2, { up: rand.pick(-5, -7, -12) }));
      else if (what.startsWith("roll")) out.push(piece(reel, rand.pick(home, snare, home) / 2, { times: Number(what.slice(4)) }));
      else if (left < 2) out.push(piece(reel, home / 2, { times: 2 }));
      else {
        i++;
        if (what === "up") out.push(piece(reel, snare / 2, { long: 1, times: rand.pick(4, 6, 8), climb: rand.pick(7, 12, 12) }));
        if (what === "down") out.push(piece(reel, snare / 2, { long: 1, times: rand.pick(4, 6, 8), climb: -12 }));
        if (what === "backs") out.push(piece(reel, home / 2, { long: 1, back: true }));
        if (what === "slow") out.push(piece(reel, home / 2, { long: 1, slow: 2 }));
      }
      i++;
    }
  }
  return join(...out);
}
/** The end of a phrase, `left` eighths long. */
function filled(reel, home, left, rand, snares) {
  const s = rand.pick(snares) / 2, beats = left / 2;
  return rand.pick(
    () => piece(reel, s, { long: beats, times: 4 * left, climb: 12 }), () => piece(reel, s, { long: beats, times: 3 * left, climb: -12 }),
    () => join(piece(reel, s, { long: beats / 2, times: left }), piece(reel, s, { long: beats / 2, times: 2 * left })),
    () => piece(reel, home / 2, { long: beats, back: true }), () => join(piece(reel, home / 2, { long: beats / 2 }), rest(beats / 2)),
    () => join(...Array.from({ length: left }, (_, i) => piece(reel, s, { times: [2, 3, 4, 6][Math.min(3, Math.floor((4 * i) / left))] }))),
    () => piece(reel, home / 2, { long: beats, slow: 2 }), () => join(...Array.from({ length: left }, (_, i) => piece(reel, snares[i % snares.length] / 2, { up: -2 * i }))),
  )();
}

/** Drums that nobody cuts: a pattern by the sixteenth of each bar, `hit: (step, bar) => how hard`; a pair `[times, how hard]` is a roll. */
export function strokes(bars, meter, rows) {
  const all = [], steps = Math.round(4 * meter);
  for (const [hit, how] of Object.entries(rows)) for (let b = 0; b < bars; b++) for (let s = 0; s < steps; s++) {
    const x = how(s, b);
    if (!x) continue;
    if (Array.isArray(x)) { const [times, vel] = x, each = q(1 / 4).over(times); for (let k = 0; k < times; k++) all.push({ at: q(b * meter + s / 4).plus(each.times(k)), dur: each, hit, vel: vel * (0.6 + (0.4 * (k + 1)) / times) }); } else all.push(stroke(b * meter + s / 4, hit, Math.min(1, x)));
  }
  return phrase(all.sort((a, b) => a.at - b.at), q(meter).times(bars));
}
/** A stomp under it all, on the kit there is: `kick` is what it calls its lowest. */
export function stomps(bars, meter, rand, way, kick = "kick", pattern = [0, 6, 10]) {
  const last = Math.round(4 * meter) - 2;
  return strokes(bars, meter, {
    [kick]: { four: (s, b) => (s % 4 === 0 || (s === last && b % 2 === 1)) && 0.95, broken: (s, b) => (pattern.includes(s) || (b % 4 === 3 && s >= last - 4 && s % 2 === 0)) && 0.95, off: (s) => (s === 0 || s % 4 === 2) && 0.9, blast: (s) => s % 2 === 0 && (s % 4 === 0 ? 0.95 : 0.8), half: (s) => (s === 0 || s === last - 4) && 1 }[way],
  });
}
/** A blast: feet and hands by turns, as fast as they go. */
export const blasts = (bars, meter, crash = true) => strokes(bars, meter, { kick: (s) => s % 2 === 0 && 0.85, snare: (s) => s % 2 === 1 && 0.8, ride: (s) => s % 2 === 0 && 0.6, ...(crash && { crash: (s, b) => s === 0 && b % 4 === 0 && 0.9 }) });
/** Hats that roll and a clap on the third beat, over half of the pace. */
export function trapped(bars, meter, rand, busy = 0.4) {
  const plan = Array.from({ length: 8 }, () => Array.from({ length: 16 }, () => (rand.chance(busy * 0.35) ? [rand.pick(2, 3, 3, 4, 6), 0.75] : 0))), clap = meter === 3 ? 4 : 8;
  return strokes(bars, meter, { hat: (s, b) => (s % 2 === 0 ? plan[b % 8][s % 16] || (s % 4 === 0 ? 0.8 : 0.6) : 0), clap: (s) => s === clap && 0.95, open: (s, b) => b % 2 === 1 && s === 4 * meter - 2 && 0.6, snare: (s, b) => b % 4 === 3 && s >= 4 * meter - 3 && 0.6 });
}
/** Field drums: they roll towards every other bar. */
export const marched = (bars, meter) => strokes(bars, meter, { snare: (s, b) => (b % 2 === 1 && s >= 4 * meter - 6 ? [2, 0.7] : [0, 3, 4, 6, 8, 11, 12, 14].includes(s) ? (s % 4 === 0 ? 0.85 : 0.45) : 0), bass: (s) => (s === 0 || s === (meter === 3 ? 8 : 8)) && 0.9, cymbal: (s, b) => s === 0 && b % 4 === 0 && 0.7 });
