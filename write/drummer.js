// The breaks somebody might play into the tape machine, and how they are cut up again. A break is two bars of strokes by the sixteenth;
// once it is on tape it is sixteen eighths (twelve of a waltz), and what is written about those is the remix.

/** Two bars in four. `top` is who keeps time: ride or hat, and on which steps. */
const FOURS = [
  { kick: [0, 2, 10, 11, 16, 18, 26], snare: [4, 12, 20, 30], ghost: [7, 9, 15, 17, 23, 25], top: ["ride", "n => n % 2 === 0"] },
  { kick: [0, 6, 10, 16, 19, 26], snare: [4, 12, 20, 28], ghost: [7, 9, 14, 23, 25, 31], top: ["hat", "n => n % 2 === 0"], more: [["open", [14]]] },
  { kick: [0, 3, 10, 16, 22, 25], snare: [4, 12, 20, 28, 30], ghost: [6, 9, 15, 17, 27], top: ["hat", "n => n % 4 !== 2"], more: [["ride", [2, 6, 10, 14]]] },
  { kick: [0, 2, 8, 10, 16, 21, 26], snare: [4, 12, 20, 28], ghost: [1, 7, 11, 15, 19, 23, 31], top: ["ride", "n => n % 4 === 0 || n % 8 === 6"] },
  { kick: [0, 7, 10, 18, 23, 26], snare: [4, 12, 20, 28, 31], ghost: [2, 9, 14, 17, 25], top: ["hat", "n => n % 2 === 0"], more: [["crash", [0]]] },
  { kick: [0, 2, 6, 10, 14, 16, 18, 22, 27], snare: [4, 12, 20, 28], ghost: [9, 15, 25, 30], top: ["bell", "n => n % 4 === 2"], more: [["hat", [0, 4, 8, 12]]] },
  { kick: [0, 10, 13, 16, 24, 26], snare: [4, 14, 20, 28], ghost: [7, 9, 11, 18, 23, 30], top: ["ride", "n => n % 2 === 0"] },
  { kick: [0, 3, 6, 10, 16, 19, 26], snare: [4, 12, 20, 26, 28], ghost: [2, 7, 9, 15, 22, 31], top: ["hat", "(n, bar) => (n + bar) % 3 === 0"], more: [["open", [22]]] },
];
/** And two in three. */
const THREES = [
  { kick: [0, 6, 12, 14], snare: [4, 8, 16, 20], ghost: [3, 7, 10, 15, 22], top: ["ride", "n => n % 2 === 0"] },
  { kick: [0, 2, 7, 12, 19], snare: [8, 20], ghost: [4, 6, 10, 16, 18, 23], top: ["hat", "n => n % 2 === 0"], more: [["open", [10]]] },
  { kick: [0, 5, 12, 14, 18], snare: [4, 8, 20], ghost: [2, 7, 11, 16, 23], top: ["ride", "n => n % 4 === 0"] },
  { kick: [0, 3, 6, 12, 15], snare: [8, 16, 20], ghost: [5, 10, 11, 22], top: ["bell", "n => n % 4 === 2"], more: [["hat", [0, 4, 8]]] },
];
export const breaksOf = (meter) => (meter === 3 ? THREES : FOURS);

/** A break as rows of a program: `[["kick", "[0, 2]"], …]`. */
export const strokesOf = ({ kick, snare, ghost, top, more = [] }) => [[top[0], top[1]], ["kick", list(kick)], ["snare", list(snare)], ["ghost", list(ghost)], ...more.map(([hit, on]) => [hit, list(on)])];
const list = (x) => `[${x.join(", ")}]`;

/** Which eighths of it begin with a snare, with a kick, and with neither. */
function known({ kick, snare }, half) {
  const on = (all) => [...new Set(all.filter((s) => s % 2 === 0).map((s) => s / 2))], snares = on(snare), kicks = on(kick).filter((x) => !snares.includes(x));
  return { snares, kicks: kicks.length ? kicks : [0], rest: Array.from({ length: 2 * half }, (_, i) => i).filter((x) => !snares.includes(x) && !kicks.includes(x)) };
}

/**
 * Bars of a break cut up, each a row of a program. `wild` 0 leaves it as it was played, 1 mends a corner, 2 deals it anew with the snare where
 * one waits for it, 3 has no manners. `say` names what is done to a piece: `{ cut, back, stairs, half, rust }`.
 */
export function chopped(rand, beat, { meter, bars = 2, wild = 1, say }) {
  const half = 2 * meter, { snares, kicks, rest } = known(beat, half), spots = snares.filter((x) => x < half), rows = [];
  if (!wild) return [`(i, bar) => i + ${half} * (bar % 2)`];
  // (One hand has its favourites: whoever cuts does the same few things again.)
  const loves = rand.pick([[4, 4, 6], [3, 6, 6], [4, 8, 8], [6, 4, 3], [2, 4, 8]]), trick = rand.shuffle(["cut", "back", "stairs", "cut", ...(wild > 1 ? ["half", "rust", "cut"] : []), ...(wild > 2 ? ["stairs", "none", "cut"] : [])]);
  let turn = rand.int(0, 5);
  for (let bar = 0; bar < bars; bar++) {
    const row = [], second = half * (bar % 2), many = wild + (bar % 2), at = new Set([half - (rand.chance(0.6) ? 2 : 1)]);
    for (let i = 0; i < many * 2 && at.size < many; i++) at.add(rand.int(1, half - 1));
    for (let i = 0; i < half; i++) {
      const snare = spots.includes(i), as = snare ? (wild > 1 && rand.chance(0.5) ? rand.pick(snares) : (snares.includes(i + second) ? i + second : i)) : wild > 1 && rand.chance(0.18 * wild) ? rand.pick(rand.chance(0.6) ? kicks : rest) : i + second;
      if (!at.has(i) || (i === 0 && wild < 3)) { row.push(String(as)); continue; }
      const does = trick[turn++ % trick.length], left = half - i, of = rand.chance(0.65) ? rand.pick(snares) : as;
      if (does === "stairs" && left >= 2) { row.push(`${say.stairs}(${of})`); i++; }
      else if (does === "half" && left >= 2) { row.push(`${say.half}(${as})`); i++; }
      else if (does === "rust" && left >= 2) { row.push(`${say.rust}(${as})`); i++; }
      else if (does === "back") row.push(`${say.back}(${of})`);
      else if (does === "none" && !snare) row.push("null");
      else { const n = rand.pick(loves); row.push(n === 4 ? `${say.cut}(${of})` : `${say.cut}(${of}, ${n})`); }
    }
    rows.push(`[${row.join(", ")}]`);
  }
  return rows;
}
/** The rows that lead to somewhere: quicker and quicker, one piece. */
export const ladders = (rand, beat, { meter, say }) => {
  const { snares } = known(beat, 2 * meter), of = rand.pick(snares), n = 2 * meter;
  return rand.pick([
    `[${[4, 4, 6, 6, 8, 8, 12, 16].slice(8 - n).join(", ")}].map(n => ${say.cut}(${of}, n))`,
    `[${[2, 2, 3, 3, 4, 6, 8, 12].slice(8 - n).join(", ")}].map(n => ${say.cut}(${of}, n))`,
    `[${Array.from({ length: n / 2 }, (_, i) => `${say.stairs}(${of}, ${4 * (i + 1)})`).join(", ")}]`,
    `zoom(${of}, { long: ${n}, up: 12 })`,
  ]);
};
