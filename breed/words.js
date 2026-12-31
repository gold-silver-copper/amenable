// The words a remix is written in, and what each of them means. A remix is a tree: which breaks, how the knife goes, who has the bass, how voice and
// band are treated, and the way through it all. The knife works in eighths. A bar of it is a row of cells, each a piece of whatever is cut, so the
// same knife cuts the break, the voice and the band, and where two are given the same one they are cut together.
//
//   at(last, stairs(8, up), hold(3, go))     three eighths go round, against four; the last of the bar runs up a stair

import { Language } from "./language.js";
import { random } from "../sound/random.js";

export const KITS = ["break", "studio", "metal", "steel", "tight-heavy", "room", "press", "cellar", "wood", "heavy", "blast", "hall", "machine", "tight", "dusty", "gabber"];

const GRAMMAR = {
  Remix: { remix: ["Pace", "Pitch", "Tape", "Tape", "Knife", "Knife", "Knife", "Low", "Low", "Tops", "Tops", "Voice", "Voice", "Band", "Band", "Wear", "Weight", "Way"] },
  // Which of the paces that fit the song, and how high it is: as it is, as its speed makes it, or further.
  Pace: ["near", "over", "far"], Pitch: ["own", "with", "up", "down"],

  // ---- A break: two bars somebody plays, recorded at a pace of its own ----
  Tape: { tape: ["Kit", "Beat", "Reel"] },
  Kit: KITS, Reel: ["slow", "even", "fast"],
  Beat: {
    amen: [], think: [], funky: [], step: [], blast: [], floor: [], half: [], march: [], tumble: [], own: [],
    round: ["Few", "Turn"], ghosts: ["Dice", "Beat"], push: ["Beat"], twice: ["Beat"], bare: ["Beat"], ride: ["Beat"], after: ["Beat", "Beat"],
  },
  Few: [3, 5, 6, 7], Turn: [0, 1, 2, 3], Dice: [1, 2, 3, 4, 5, 6],

  // ---- The knife ----
  Knife: { go: [], then: ["Knife", "Knife"], fourth: ["Knife", "Knife"], halves: ["Knife", "Knife"], turned: ["Eighths", "Knife"], dealt: ["Dice", "Knife"], hold: ["Held", "Knife"], at: ["Places", "Trick", "Knife"] },
  Eighths: [1, 2, 3, 4, 6], Held: [1, 2, 3, 5],
  Places: { last: [], ends: [], back: [], off: [], front: [], third: [], sung: [], still: [], round: ["Few", "Turn"], some: ["Dice"] },
  Trick: { roll: ["Times"], stairs: ["Times", "Goes"], zoom: [], back: [], stop: [], slow: [], stagger: [], gate: ["Times"], crush: [], gap: [], from: ["Eighths"], thrown: [], triple: [] },
  Times: [2, 3, 4, 6, 8, 12], Goes: ["up", "down", "level"],
  // Whoever is cut names one of the three knives, and may do something with it.
  Hand: { a: [], b: [], c: [], then: ["Hand", "Hand"], late: ["Hand"], also: ["Places", "Trick", "Hand"] },

  // ---- Under and over it ----
  Low: { low: ["Sound", "Steps", "Line"] },
  Sound: ["808", "torn", "reese", "rust", "own"], Steps: ["held", "kicks", "runs", "offs", "gallop", "answer", "dotted"], Line: ["root", "octave", "fifth", "slide", "climb"],
  Tops: { none: [], hats: ["Every", "Rolls"], claps: [], stomp: ["Feet"], bell: [], rims: ["Few", "Turn"], two: ["Tops", "Tops"] },
  Every: [1, 2, 4], Rolls: ["plain", "ends", "often"], Feet: ["four", "three", "double"],
  Voice: { whole: [], cut: ["Hand"], call: ["Hand"], said: ["Held"], gone: [] },
  Band: { whole: [], cut: ["Hand"], call: ["Hand"], pump: [], stabs: ["Few", "Turn"] },
  Wear: ["clean", "worn", "copy"], Weight: ["even", "drums", "song", "bass"],

  // ---- The way through ----
  Way: { way: ["Open", "Arc", "Arcs", "Close"] },
  Arcs: { more: ["Arc", "Arcs"], end: [] },
  Arc: { arc: ["Breath", "Rise", "Drop"], rush: ["Rise", "Drop"] },
  Open: { quiet: ["Where"], voice: ["Where"], tape: ["Where"], cold: [] },
  Close: { quiet: [], voice: [], cut: [], melt: [] },
  Breath: { breath: ["Long", "Where", "Calm"] },
  Long: [4, 8], Where: ["hook", "next", "quiet", "verse"],
  Calm: ["voice", "band", "half", "under", "copy", "ticks"],
  Rise: { rise: ["Wound", "Hush"], sudden: ["Hush"] },
  Wound: { roll: [], climb: [], halt: [], loop: [], backwards: [], bare: [], march: [], both: ["Wound", "Wound"] },
  Hush: [0, 1, 2, 3],
  Drop: { drop: ["Where", "Unit", "Units"] },
  Units: { then: ["Unit", "Units"], end: [] },
  // Four bars: who drums and how that is cut, which bass, which tops, who sings and who plays, and how it turns into the next four.
  Unit: { unit: ["Who", "Hand", "Which", "Which", "One", "One", "Trick"], naked: ["Who", "Hand", "One"], half: ["Unit"], other: ["Unit"] },
  Who: ["one", "two", "both", "trade"], Which: ["one", "two", "none"], One: ["one", "two"],
};

export const LANG = new Language(GRAMMAR, { Knife: 3, Hand: 2, Beat: 2, Tops: 2, Wound: 2, Unit: 3, Drop: 6 });
/** Where each part of a remix stands in its tree: what can be locked. */
export const PARTS = { drums: [3, 4, 10, 11], cuts: [5, 6, 7], bass: [8, 9], voice: [12, 13], band: [14, 15], tape: [16, 17], form: [18] };
/** Whether a place in a tree may be changed, where so many parts are locked. A remix keeps its pace while anything of it is locked: it would not be what was heard. */
export const free = (locked = []) => { const shut = new Set(locked.flatMap((p) => PARTS[p])); if (locked.length) { shut.add(1); shut.add(2); } return (path) => !shut.has(path[0]); };

/** How likely each word is before anybody has said what he likes: what is not here is 1. */
export const PRIOR = {
  "Knife:go": 0.5, "Knife:at": 4, "Knife:fourth": 1.5, "Knife:dealt": 0.8, "Knife:hold": 0.8, "Kit:break": 3, "Kit:studio": 2, "Kit:metal": 2, "Kit:hall": 0.4, "Kit:blast": 0.7, "Kit:machine": 0.7, "Kit:dusty": 0.7,
  "Beat:amen": 3, "Beat:think": 2, "Beat:funky": 2, "Beat:half": 0.4, "Beat:floor": 0.4, "Beat:march": 0.6, "Beat:bare": 0.5, "Pace:near": 2, "Pitch:with": 2, "Pitch:down": 0.5,
  "Trick:roll": 2, "Trick:stairs": 2, "Trick:gap": 0.7, "Trick:crush": 0.7, "Trick:slow": 0.7, "Trick:thrown": 0.7, "Times:12": 0.4, "Times:2": 0.7,
  "Voice:whole": 1.5, "Voice:cut": 2, "Voice:call": 2.5, "Voice:gone": 0.4, "Voice:said": 0.7, "Band:cut": 2, "Band:whole": 1.3, "Which:one": 2, "Which:two": 1.5, "Tops:none": 0.6, "Tops:hats": 2,
  "Arcs:more": 3, "Units:then": 2.5, "Unit:unit": 5, "Unit:naked": 0.6, "Unit:half": 0.5, "Arc:arc": 3, "Where:hook": 2, "Where:next": 2, "Open:cold": 0.5, "Rise:rise": 3, "Hush:0": 0.7, "Hush:3": 0.3,
  "Wear:clean": 1.5, "Weight:even": 2, "Long:8": 0.8, "Calm:voice": 1.5, "Sound:808": 1.5, "Sound:reese": 1.3,
};

// ---- The knife ----

/** A row of so many eighths as they come: `at` where each is taken from, counted from the beginning of its bar. */
const asIs = (n) => Array.from({ length: n }, (_, i) => ({ at: i, times: 1, long: 1 }));
/** `k` of `n`, spread as evenly as can be, begun `turn` later. */
export const even = (k, n, turn = 0) => Array.from({ length: n }, (_, i) => i).filter((i) => { const j = (((i - turn) % n) + n) % n; return Math.floor((j * k) / n) !== Math.floor(((j - 1) * k) / n) || j === 0; });

const PLACES = {
  last: ({ n }) => [n - 1], ends: ({ n }) => [n / 2 - 1, n - 1], back: ({ n }) => Array.from({ length: n >> 2 || 1 }, (_, i) => 2 + 4 * i), off: ({ n }) => Array.from({ length: n / 2 }, (_, i) => 2 * i + 1).filter((i) => i % 4 === 3 || i === n - 3),
  front: () => [0], third: ({ n }) => [3, 6].filter((i) => i < n),
  sung: ({ sung, bar }) => sung(bar).slice(0, 3), still: ({ still, bar }) => still(bar).slice(0, 3),
  round: ({ n }, few, turn) => even(Math.min(few, n - 1), n, turn).slice(1), some: ({ n, bar }, dice) => { const r = random(`some ${dice} ${bar % 4}`); return [r.int(1, n - 1), r.int(2, n - 1)]; },
};
/** What is done to a cell. A trick that takes longer than an eighth has the next one too. */
const TRICKS = {
  roll: (c, times) => ({ ...c, times }), stairs: (c, times, goes) => ({ ...c, times: Math.max(3, times), long: 2, climb: { up: 12, down: -12, level: 0 }[goes], steps: true }),
  zoom: (c) => ({ ...c, long: 2, zoom: true }), back: (c) => ({ ...c, rev: !c.rev }), stop: (c) => ({ ...c, long: 2, stop: true }), slow: (c) => ({ ...c, long: 2, slow: true }),
  stagger: (c) => ({ ...c, stagger: true }), gate: (c, times) => ({ ...c, gate: Math.min(8, times) }), crush: (c) => ({ ...c, crush: true }), gap: (c) => ({ ...c, gap: true }),
  from: (c, by) => ({ ...c, at: c.at - by }), thrown: (c) => ({ ...c, thrown: true }), triple: (c) => ({ ...c, times: 3, long: 2 }),
};
/** A trick done at some places of a row. (Who takes two eighths ends with the bar.) */
export function tricked(row, places, [word, ...inputs], n = row.length) {
  const out = row.map((c) => ({ ...c }));
  for (const i of places) if (out[i]) { const c = TRICKS[word](out[i], ...inputs); c.long = Math.min(c.long, n - i); out[i] = c; }
  return out;
}
const KNIFE = {
  go: ({ n }) => asIs(n),
  then: (to, a, b) => knife(to.bar % 2 ? b : a, to), fourth: (to, a, b) => knife(to.bar % 4 === 3 ? b : a, to),
  halves: (to, a, b) => { const x = knife(a, to), y = knife(b, to), h = to.n / 2; return [...x.slice(0, h).map((c, i) => ({ ...c, long: Math.min(c.long, h - i) })), ...y.slice(h)]; },
  turned: (to, by, a) => { const x = knife(a, to), { n } = to; return x.map((_, i) => ({ ...x[(i + by) % n], long: Math.min(x[(i + by) % n].long, n - i) })); },
  // (The one stays where it is: a bar is known by it.)
  dealt: (to, dice, a) => { const x = knife(a, to), { n } = to, r = random(`dealt ${dice} ${to.bar % 2}`), from = [0, ...r.shuffle(asIs(n).slice(1).map((c) => c.at))]; return x.map((c, i) => { const f = r.chance(0.6) ? from[i] : i; return { ...c, at: c.at - i + f }; }); },
  hold: (to, held, a) => { const x = knife(a, to), { n } = to; return x.map((c, i) => ({ ...c, at: c.at - i + (i % held) })); },
  at: (to, [word, ...inputs], trick, a) => tricked(knife(a, to), PLACES[word](to, ...inputs), trick),
};
/** A knife's row for a bar: `to` is `{ n, bar, sung(bar), still(bar) }`, how many eighths a bar has, which bar it is, and in which of its eighths somebody begins to sing or nobody does. */
export const knife = ([word, ...inputs], to) => KNIFE[word](to, ...inputs);
/** The same by whoever names one of the knives `named` (`{ a, b, c }`). */
export function hand([word, ...inputs], to, named) {
  if (word in named) return knife(named[word], to);
  if (word === "then") return hand(inputs[to.bar % 2], to, named);
  if (word === "late") { const x = hand(inputs[0], to, named), h = to.n / 2; return [...asIs(to.n).slice(0, h), ...x.slice(h)]; }
  const [[where, ...more], trick, a] = inputs;
  return tricked(hand(a, to, named), PLACES[where](to, ...more), trick);
}

// ---- Beats ----

const s = (text) => [...text.replaceAll(" ", "")].flatMap((c, i) => (c === "." ? [] : [[i, { x: 0.8, X: 1, o: 0.36, g: 0.24 }[c]]]));
/** Two bars in sixteenths, as they are known. (In three a bar is as long as three quarters of these.) */
const BEATS = {
  amen: { kick: "X.x.......xx.... X.x.......x.....", snare: "....X..g.g..X..g ....X..g.g....X.", ride: "x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.x.", crash: "................ ..........x....." },
  think: { kick: "X.....x...x..x.. X.....x...x.....", snare: "....X..o.g.oX... ....X..o.g..X.oo", hat: "x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.x.", open: "..............x. ..............x." },
  funky: { kick: "X.x...x...x..x.. X.x...x...x..x..", snare: "....X..o.o.oX..o ....X..o.o.oX..o", hat: "xxxxxxx.xxxxx.xx xxxxxxx.xxxxx.xx", open: ".......x.....x.. .......x.....x.." },
  step: { kick: "X.........X..... X.....x...X.....", snare: "....X.......X... ....X..g....X..g", hat: "x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.xx" },
  blast: { kick: "X.x.x.x.x.x.x.x. X.x.x.x.x.x.x.x.", snare: ".x.x.x.x.x.x.x.X .x.x.x.x.x.xXxXx", hat: "x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.x.", crash: "X............... X..............." },
  floor: { kick: "X...X...X...X... X...X...X...X.x.", snare: "....X.......X... ....X.......X..o", open: "..x...x...x...x. ..x...x...x...x." },
  half: { kick: "X.....x.......x. X..x......x.....", snare: "........X....... ........X......g", hat: "x.x.x.x.x.x.x.x. x.x.x.x.x.x.xxxx" },
  march: { kick: "X.......X....... X.......X...X...", snare: "x.gxx.gxX.gxx.xx x.gxx.gxX.xxxxXx" },
  tumble: { kick: "X..x..x..x..x... X..x..x..x..x...", snare: "....X..o..X..o.. ....X..o..X.o.X.", floor: "..............x. ..........x..x.x", tom: "............x... .........x..x...", hat: "x.x.x.x.x.x.x.x. x.x.x.x.x.x.x.x." },
};
/** A bar of a beat in `n` sixteenths. */
const barsOf = (beat, n) => Object.entries(BEATS[beat]).flatMap(([hit, text]) => { const [a, b] = text.split(" "); return [a, b].flatMap((bar, k) => s(bar).filter(([i]) => i < n).map(([i, vel]) => ({ at: k * n + i, hit: hit === "snare" && vel < 0.5 ? "ghost" : hit, vel }))); });
const TOP = new Set(["hat", "open", "ride", "bell"]);
/** The strokes of two bars of `n` sixteenths, `[{ at, hit, vel }]`; `own` are those the song has itself. */
export function strokes([word, ...inputs], n, own) {
  const of = (b) => strokes(b, n, own), at = (all, b) => all.filter((e) => Math.floor(e.at / n) === b);
  switch (word) {
    case "own": return own.length > 3 ? own : barsOf("amen", n);
    case "round": return [...barsOf("step", n).filter((e) => e.hit !== "kick"), ...[0, 1].flatMap((b) => even(inputs[0], n, 0).map((i) => ({ at: b * n + ((i + (i && b ? inputs[1] : 0)) % n), hit: "kick", vel: i ? 0.8 : 1 })))];
    case "ghosts": { const all = of(inputs[1]), taken = new Set(all.filter((e) => !TOP.has(e.hit)).map((e) => e.at)), r = random(`ghosts ${inputs[0]}`); return [...all, ...Array.from({ length: 2 * n }, (_, i) => i).filter((i) => i % 2 && !taken.has(i) && r.chance(0.45)).map((i) => ({ at: i, hit: "ghost", vel: r.between(0.2, 0.36) }))]; }
    case "push": { let last = null; const all = of(inputs[0]); for (const e of all) if (e.hit === "snare" && e.at >= n && (!last || e.at > last.at)) last = e; return all.map((e) => (e === last ? { ...e, at: Math.min(2 * n - 1, e.at + 1) } : e)); }
    case "twice": { const all = of(inputs[0]), taken = new Set(all.filter((e) => e.hit === "kick").map((e) => e.at)); return [...all, ...all.filter((e) => e.hit === "kick" && e.at % 4 === 0 && e.at + 1 < 2 * n && !taken.has(e.at + 1)).map((e) => ({ ...e, at: e.at + 1, vel: 0.7 }))]; }
    case "bare": return of(inputs[0]).filter((e) => !TOP.has(e.hit));
    case "ride": return [...of(inputs[0]).filter((e) => !TOP.has(e.hit)), ...Array.from({ length: n }, (_, i) => ({ at: 2 * i, hit: "ride", vel: i % 2 ? 0.5 : 0.75 }))];
    case "after": return [...at(of(inputs[0]), 0), ...at(of(inputs[1]), 1)];
    default: return barsOf(word, n);
  }
}
/** The pace a tape is recorded at: what is far under the song's is heard high and quick. */
export const REELS = { slow: 116, even: 140, fast: 166 };
