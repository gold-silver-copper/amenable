// What a knife does to a stretch of anything that goes by in sixteenths. Each gives pieces, `{ at, long, src, speed, to, rev, gain }`: where a piece is heard, for
// how long, from which sixteenth it is taken, how fast it is read. The same cut can be made in the song and in the drums at once.

/** Semitones of a stair, and what is left of a sound's speed at the foot of a fall. */
const STAIR = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19];
const up = (semis) => 2 ** (semis / 12);

export const CUTS = {
  /** One slice, over and over. */
  stutter(rand, at, long) { const each = rand.pick(long > 4 ? [1, 2, 1.5] : [0.5, 1, 1]), out = []; for (let x = 0; x < long - 0.01; x += each) out.push({ at: at + x, long: Math.min(each, long - x), src: at }); return out; },
  /** It gets shorter each time, until it is a tone. */
  zoom(rand, at, long) { const out = []; for (let x = 0, each = long / 2; x < long - 0.01;) { out.push({ at: at + x, long: Math.min(each, long - x), src: at }); x += each; if (long - x > 0.01) each = Math.max(0.25, Math.min(each, (long - x) / 2)); } return out; },
  /** Each slice is higher than the last. */
  stairs(rand, at, long) { const each = long > 4 ? rand.pick(1, 2) : rand.pick(0.5, 1), way = rand.chance(0.7) ? 1 : -1, out = []; for (let x = 0, k = 0; x < long - 0.01; x += each, k++) out.push({ at: at + x, long: Math.min(each, long - x), src: at, speed: up(way * STAIR[k % STAIR.length] * (way < 0 ? 0.7 : 1)) }); return out; },
  /** Three, three and two: it trips and catches itself. */
  stagger(rand, at, long) { const out = []; for (let x = 0, k = 0; x < long - 0.01; k++) { const each = Math.min(long - x, [1.5, 1.5, 1][k % 3] * (long > 4 ? 2 : 1)); out.push({ at: at + x, long: each, src: at + (k % 3 === 2 ? 2 : 0) }); x += each; } return out; },
  /** Backwards. */
  mirror(rand, at, long) { const half = long / 2; return rand.chance(0.5) || long < 4 ? [{ at, long, src: at, rev: true }] : [{ at, long: half, src: at }, { at: at + half, long: half, src: at, rev: true }]; },
  /** Eighths dealt anew. */
  deal(rand, at, long) { const each = long > 4 ? 2 : 1, all = Array.from({ length: Math.floor(long / each) }, (_, k) => at + k * each), dealt = [all[0], ...rand.shuffle(all.slice(1))]; return dealt.map((src, k) => ({ at: at + k * each, long: each, src })); },
  /** A thumb on the reel. */
  brake(rand, at, long) { return [{ at, long, src: at, speed: 1, to: 0.04 }]; },
  /** Nothing where something was, every other time. */
  gate(rand, at, long) { const each = rand.pick(0.5, 1), out = []; for (let x = 0; x < long - 0.01; x += 2 * each) out.push({ at: at + x, long: each, src: at + x }); return out; },
  /** Half as fast, an octave down. */
  sink(rand, at, long) { return [{ at, long, src: at, speed: 0.5 }]; },
  /** First as it is, then the same again twice as fast. */
  double(rand, at, long) { const h = long / 2; return [{ at, long: h, src: at }, { at: at + h, long: h / 2, src: at, speed: 2 }, { at: at + 1.5 * h, long: h / 2, src: at, speed: 2 }]; },
};
export const CUTTERS = Object.keys(CUTS);

/** A stretch that goes on as it is, but for its cuts: `cuts` are lists of pieces, and what they stand over is taken out of it. */
export function carved(from, to, cuts) {
  const holes = cuts.filter((c) => c.length || c.empty).map((c) => [c.from ?? Math.min(...c.map((p) => p.at)), c.to ?? Math.max(...c.map((p) => p.at + p.long))]).sort((a, b) => a[0] - b[0]), out = [];
  let at = from;
  for (const [a, b] of holes) { if (a > at + 0.001) out.push({ at, long: Math.min(a, to) - at, src: at, plain: true }); at = Math.max(at, b); }
  if (to > at + 0.001) out.push({ at, long: to - at, src: at, plain: true });
  return [...out, ...cuts.flat()].sort((a, b) => a.at - b.at);
}
/** A cut that says over how much it stands, though it be silent in parts. */
export const cutting = (name, rand, at, long) => Object.assign(CUTS[name](rand, at, long), { from: at, to: at + long, name });
/** Nothing at all for so long. */
export const hole = (at, long) => Object.assign([], { from: at, to: at + long, empty: true });
