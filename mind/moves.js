// What a hand does to a tape. A move is asked for so many sixteenths and says which pieces lie there instead: each is `{ at, len, src }`, from step `at` for `len`, and what is
// on the tape at step `src` of the same bar; and it may be so many semitones off (`semis`), go backwards (`back`), slow down to so much of its speed (`ends`), be drawn out (`slow`: how much
// of the tape goes by), be chopped (`gate`), softer (`g`), torn into steps (`crush`), or sent off (`echo`, `room`). It does not say of what: so one move is done to the song and to the
// break at once, or to one against the other.

const row = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** Pieces of these lengths one after another, all taken from one place. */
const chain = (at, lens, f = () => ({})) => { let t = at; return lens.map((len, i) => { const p = { at: t, len, src: at, ...f(i, lens.length) }; t += len; return p; }); };
/** Steps of a chord or of nothing but fourths: a stair one can hum. */
const STAIRS = [[0, 3, 5, 7, 10, 12, 15, 17], [0, 2, 4, 7, 9, 12, 14, 16], [0, 5, 10, 15, 20, 24, 24, 24], [0, 1, 2, 3, 4, 5, 6, 7], [0, 7, 12, 19, 24, 19, 12, 7]];

/**
 * All of them: `lens` how long each may be, `heat` where it is at home, `odd` how strange it is (0 to 1), `say` what a listener would call it,
 * and `does(at, len, luck)` the pieces.
 */
export const MOVES = {
  stutter: { lens: [2, 4], heat: [0.3, 1], odd: 0.1, say: "stutters", does: (at, len, luck) => { const d = luck.pick(len > 2 ? [1, 1, 0.5, 2 / 3, 4 / 3] : [1, 0.5, 2 / 3, 0.25]); return chain(at, row(Math.round(len / d), () => d), (i) => ({ g: i ? 0.88 : 1 })); } },
  stairs: { lens: [4, 6, 8], heat: [0.4, 1], odd: 0.3, say: "climbs the stairs", does: (at, len, luck) => { const d = luck.pick(len > 4 ? [1, 2] : [0.5, 1]), n = Math.round(len / d), up = luck.pick(STAIRS); return chain(at, row(n, () => d), (i) => ({ semis: up[Math.min(7, i)] })); } },
  cellar: { lens: [4, 6, 8], heat: [0.3, 1], odd: 0.35, say: "falls down the stairs", does: (at, len, luck) => { const d = luck.pick(1, 2), n = Math.round(len / d), down = luck.pick(STAIRS); return chain(at, row(n, () => d), (i) => ({ semis: -Math.min(19, down[Math.min(7, i)]) })); } },
  zoom: { lens: [4, 8], heat: [0.5, 1], odd: 0.25, say: "zooms in", does: (at, len, luck) => { const lens = len > 4 ? [2, 1, 1, 0.5, 0.5, 0.5, 0.5, ...row(8, () => 0.25)] : [1, 0.5, 0.5, ...row(4, () => 0.25), ...row(8, () => 0.125)], up = luck.pick(0, 0, 7, 12); return chain(at, lens, (i, n) => ({ semis: (up * i) / n, g: 1 - 0.25 * (i / n) })); } },
  away: { lens: [4, 8], heat: [0.4, 1], odd: 0.3, say: "zooms out", does: (at, len) => chain(at, len > 4 ? [...row(8, () => 0.25), 0.5, 0.5, 0.5, 0.5, 1, 1, 2] : [...row(8, () => 0.125), ...row(4, () => 0.25), 0.5, 0.5, 1]) },
  mirror: { lens: [2, 4, 8], heat: [0.2, 1], odd: 0.2, say: "looks in the mirror", does: (at, len) => [{ at, len: len / 2, src: at }, { at: at + len / 2, len: len / 2, src: at + len / 2, back: true }] },
  back: { lens: [1, 2, 4], heat: [0.1, 1], odd: 0.2, say: "goes backwards", does: (at, len) => [{ at, len, src: at + len, back: true }] },
  brake: { lens: [4, 6, 8], heat: [0.2, 1], odd: 0.3, say: "puts a thumb on the reel", does: (at, len) => [{ at, len, src: at, ends: 0.06 }] },
  stagger: { lens: [6, 8], heat: [0.35, 1], odd: 0.2, say: "staggers", does: (at, len, luck) => { const lens = len === 8 ? luck.pick([[3, 3, 2], [2, 3, 3], [1.5, 1.5, 1.5, 1.5, 2]]) : luck.pick([[3, 3], [1.5, 1.5, 3], [2, 2, 2]]), turn = luck.pick(0, 0, -5, 7); return chain(at, lens, (i) => ({ semis: i % 2 ? turn : 0, g: 1 - 0.08 * i })); } },
  again: { lens: [2, 4, 8], heat: [0.15, 1], odd: 0, from: (len) => len, say: "says it again", does: (at, len) => [{ at, len, src: at - len }] },
  deal: { lens: [8, 12, 16], heat: [0.5, 1], odd: 0.2, say: "deals the cards anew", does: (at, len, luck) => { const n = len / 2, cards = luck.shuffle(row(n, (i) => i)); return cards.map((c, i) => ({ at: at + 2 * i, len: 2, src: at + 2 * (i ? c : 0), back: luck.chance(0.15) })); } },
  gate: { lens: [4, 8, 16], heat: [0.1, 0.9], odd: 0.1, say: "opens and shuts the door", does: (at, len, luck) => [{ at, len, src: at, gate: [luck.pick(1, 1, 0.5, 4 / 3, 2), luck.pick(0.35, 0.5, 0.6)] }] },
  smear: { lens: [4, 6, 8], heat: [0, 0.8], odd: 0.5, say: "holds on to one moment", does: (at, len) => [{ at, len, src: at, slow: 0.1, room: 0.5 }] },
  twice: { lens: [2, 4], heat: [0.5, 1], odd: 0.35, say: "says it twice as fast, twice", does: (at, len) => [0, 1].map((i) => ({ at: at + (i * len) / 2, len: len / 2, src: at, semis: 12 })) },
  deep: { lens: [4, 8], heat: [0.1, 0.9], odd: 0.45, say: "drops an octave", does: (at, len) => [{ at, len, src: at, semis: -12 }] },
  drill: { lens: [1, 2], heat: [0.65, 1], odd: 0.3, say: "drills", does: (at, len, luck) => { const from = luck.pick(0, 12), to = luck.pick(-12, 0, 12, 24); return chain(at, row(Math.round(len / 0.25), () => 0.25), (i, n) => ({ semis: from + ((to - from) * i) / n })); } },
  thrown: { lens: [4, 8], heat: [0.1, 0.8], odd: 0.2, say: "throws a word away", does: (at, len) => [{ at, len: Math.min(2, len / 2), src: at, echo: 1.1 }] },
  crumbs: { lens: [2, 4], heat: [0.5, 1], odd: 0.55, say: "crumbles", does: (at, len, luck) => [{ at, len, src: at, crush: luck.pick(6, 10, 16) }] },
  threes: { lens: [8, 16], heat: [0.5, 1], odd: 0.35, say: "counts in threes", does: (at, len) => row(Math.ceil(len / 1.5), (i) => ({ at: at + 1.5 * i, len: Math.min(1.5, len - 1.5 * i), src: at + (i % 3 === 2 ? 2 : 0), g: i % 2 ? 0.85 : 1 })) },
  hole: { lens: [1, 2, 4], heat: [0.2, 1], odd: 0.1, say: "holds its breath", does: () => [] },
};
