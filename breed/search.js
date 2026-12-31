// The search nobody listens to. It keeps the best remix it knows of every kind there is (MAP-Elites, Mouret and Clune 2015), a kind being what one hears: how dense, how dark, how chopped, how much of the singer, how far
// the drop stands over the breath. So what it finds is not one good remix but good ones that are unlike. Scores are read by the thousand; what is chosen from them is rendered, and listened to.

import { CHANGES, apart, size } from "./language.js";
import { BEHAVIOURS, listenTo, read } from "./critic.js";
import { expected, signs } from "./eye.js";
import { LANG, PRIOR, free } from "./words.js";
import { express, tryOf } from "./score.js";
import { Cloth } from "../song/cloth.js";
import { render } from "../play/render.js";
import { random } from "../sound/random.js";

/** Into how many parts each behaviour is laid out. */
const FINE = [4, 3, 4, 3, 3];
/** No tree is larger than this, in words. */
const LARGEST = 330;
/** How many remixes a run nobody listens to has to give before it is run again from other chances. */
export const CORNERS = 12;

/** One that has been read: `{ tree, choices, read, hoped, quality, from, by }`: `hoped` is how good it is likely to be to anybody, `quality` to whoever chooses, `from` whom it comes of, and `by` how. */
export function one(tree, heard, from = [], by = "grown") {
  const score = express(tree, heard), known = read(score, heard, tree), hoped = known.quality ** 0.5 * expected(signs(score, heard));
  // (By the rules, and by what was learnt of how such a one sounds.)
  return { tree, choices: LANG.choices("Remix", tree), read: known, hoped, quality: hoped, from, by };
}
/** How unlike two remixes are: by what one hears, and by what they are made of. The kit, the pace and the way count for more than what lies deep in a knife. */
export function unlike(a, b) {
  let s = 0; for (const k of BEHAVIOURS) s += (a.read[k] - b.read[k]) ** 2;
  const top = [1, 2].reduce((n, i) => n + (a.tree[i] !== b.tree[i]), 0) / 2, kits = [3, 4].reduce((n, i) => n + !(a.tree[i][1] === b.tree[3][1] || a.tree[i][1] === b.tree[4][1]), 0) / 2, treats = [12, 13, 14, 15].reduce((n, i) => n + (a.tree[i][0] !== b.tree[i][0]), 0) / 4;
  return Math.sqrt(s) + 0.6 * apart(a.choices, b.choices) + 0.25 * top + 0.3 * kits + 0.2 * treats;
}

export class Archive {
  constructor() { this.cells = new Map(); this.tried = 0; }
  static cell(read) { return BEHAVIOURS.map((k, i) => Math.min(FINE[i] - 1, Math.floor(read[k] * FINE[i]))).join(""); }
  /** Keeps it, if there is nobody of its kind or nobody better. */
  add(x) {
    this.tried++;
    const key = Archive.cell(x.read), was = this.cells.get(key);
    if (was && was.quality >= x.quality) return false;
    this.cells.set(key, Object.assign(x, { key, luck: 1 }));
    return true;
  }
  get all() { return [...this.cells.values()]; }
  /** The sum of how good everybody in it is. */
  get worth() { return this.all.reduce((s, x) => s + x.quality, 0); }
  /** So many of them, each as unlike those before it as can be, the best first; nobody who is much worse than the usual. */
  corners(many, weigh = (x) => x.quality) {
    const all = this.all, usual = all.map(weigh).sort((a, b) => b - a)[Math.floor(all.length * 0.6)] ?? 0, good = all.filter((x) => weigh(x) >= usual), out = [], left = new Set(good.length >= many ? good : all);
    while (out.length < many && left.size) {
      let [best, top] = [null, -Infinity];
      for (const x of left) { const y = out.length ? Math.min(...out.map((o) => unlike(x, o))) * (0.5 + weigh(x)) : weigh(x); if (y > top) { top = y; best = x; } }
      out.push(best); left.delete(best);
    }
    return out;
  }
}

/** A child of a tree: changed once or more, by whatever has lately given something worth keeping (`luck`, a number for each way). */
export function child(parent, rand, { likes = PRIOR, other = null, locked = [], luck = null, times = 1 } = {}) {
  let tree = parent.tree; const ways = Object.keys(CHANGES), may = free(locked), by = [];
  for (let i = 0; i < times; i++) {
    const sum = ways.reduce((s, w) => s + (luck?.[w] ?? 1), 0); let x = rand() * sum, way = ways[0];
    for (const w of ways) if ((x -= luck?.[w] ?? 1) < 0) { way = w; break; }
    const next = CHANGES[way](LANG, "Remix", tree, rand, { free: may, likes, other: other?.tree });
    if (next !== tree && size(next) <= LARGEST) { tree = next; by.push(way); }
  }
  return { tree, by };
}

/**
 * Searches for so many readings, and gives an archive. `likes` says which words are likely, `weigh(x)` how good one is (by the critic, and by what the listener likes). It is a generator: it yields how far it is.
 */
export function* searching(heard, { seed = 1, budget = 900, likes = PRIOR, weigh = null, first = 0.25, fresh = 0.2, start = [] } = {}) {
  const rand = random(`search ${seed}`), archive = new Archive(), luck = Object.fromEntries(Object.keys(CHANGES).map((w) => [w, 1])), rate = (x) => { if (weigh) x.quality = weigh(x); return x; };
  for (const tree of start) archive.add(rate(one(tree, heard)));
  for (let i = start.length; i < budget; i++) {
    if (i < first * budget || archive.cells.size < 4 || rand.chance(fresh)) archive.add(rate(one(LANG.grow("Remix", rand, likes), heard)));
    else {
      // Whoever has had good children has more; and who has had many that were no good, fewer.
      const all = archive.all, sum = all.reduce((s, x) => s + x.luck * (0.3 + x.quality), 0); let y = rand() * sum, parent = all[0];
      for (const x of all) if ((y -= x.luck * (0.3 + x.quality)) < 0) { parent = x; break; }
      const other = rand.pick(all), { tree, by } = child(parent, rand, { likes, other, luck, times: rand.pick(1, 1, 2, 3) });
      if (!by.length) continue;
      const kept = archive.add(rate(one(tree, heard, [parent], by.join())));
      parent.luck = kept ? Math.min(3, parent.luck + 0.5) : Math.max(0.3, parent.luck * 0.93);
      for (const w of by) luck[w] = Math.max(0.2, luck[w] * 0.985 + (kept ? 0.06 : 0));
    }
    if (i % 25 === 24) yield i / budget;
  }
  archive.luck = luck;
  return archive;
}
export const search = (heard, how) => { const work = searching(heard, how); for (;;) { const { done, value } = work.next(); if (done) return value; } };

/** The song on the grids that were asked for, a few of them at a time. */
export class Bench {
  constructor(song, parts, heard) { Object.assign(this, { song, parts, heard, cloths: new Map() }); }
  /** The song has been told apart. */
  told(parts, heard) { this.parts = parts; this.heard = heard; this.cloths.clear(); }
  cloth({ pace, semis }) {
    const key = `${pace.step} ${pace.beats} ${semis}`, x = this.cloths.get(key) ?? new Cloth(this.song, this.parts, this.heard, pace, semis);
    this.cloths.delete(key); this.cloths.set(key, x);
    if (this.cloths.size > 3) this.cloths.delete(this.cloths.keys().next().value);
    return x;
  }
  /** Eight bars of a tree about its first drop, or its `k`-th, rendered and listened to: `{ l, r, score, span, judged }`. */
  tried(tree, k = 0) {
    const score = express(tree, this.heard), cloth = this.cloth(score), all = tryOf(score, score.drops[k] ?? score.drop), span = [all[0], Math.min(score.long, all[1])], { l, r, meters } = render(score, this.heard, cloth, span);
    return { l, r, score, span, judged: listenTo({ l, r, meters }, score, span, cloth) };
  }
}

/** How good one is that has been read and listened to: the ear counts for more than the eye. */
export const verdict = (x) => x.read.quality ** 0.35 * x.judged.quality ** 0.65;
/**
 * The best of a corner: whoever stands there, those of the archive who are most like him, and then children of the best so far (or, without `children`, more of the archive), each rendered and listened to, `budget` in all. `tell(x)` hears of each.
 */
export function* contest(bench, archive, corner, others, { budget = 6, seed = 1, likes = PRIOR, children = true } = {}) {
  const rand = random(`contest ${seed}`), { heard } = bench, near = archive.all.filter((x) => x !== corner && x.quality > 0.7 * corner.quality && unlike(x, corner) < Math.min(...others.map((o) => unlike(x, o)), Infinity)).sort((a, b) => unlike(a, corner) - unlike(b, corner)), line = [corner, ...near.slice(0, Math.max(0, Math.floor(budget / 3)))], heardOf = [];
  let best = null;
  for (let i = 0; i < budget; i++) {
    let x = line[i];
    // (One that is no good has the same faults in most of his children: then the next of the corner is asked.)
    if (!x && (best.judged.said || !children)) x = near.find((y) => !y.judged) ?? null;
    if (!x && children) {
      // (A child that is no longer of that corner is somebody else's.)
      for (let turn = 0; turn < 6 && !x; turn++) { const { tree, by } = child(best, rand, { likes, times: rand.pick(1, 2) }), y = by.length ? one(tree, heard, [best], by.join()) : null; if (y && y.quality > 0.75 * best.quality && others.every((o) => unlike(y, corner) < unlike(y, o))) x = y; }
    }
    if (!x) continue;
    const { judged } = bench.tried(x.tree); x.judged = judged; heardOf.push(x);
    if (!best || verdict(x) > verdict(best)) best = x;
    yield { x, best, part: (i + 1) / budget };
  }
  return { best, heard: heardOf };
}

/** Three that may be taken for a whole track, by its first drop; and at most so many of the others that are listened to in each. */
const LAST = 3, DROPS = 4;
/**
 * Whoever is best from end to end: a first drop says nothing of the third. Those that did best by it are heard in their other drops too, and the worst of these counts as much as all of them. `heard` are those of a contest; the one it gives
 * has `drops`, what was said of each.
 */
export function* through(bench, best, heard) {
  const line = [best, ...heard.filter((x) => x !== best && verdict(x) > 0.85 * verdict(best)).sort((a, b) => verdict(b) - verdict(a))].slice(0, LAST);
  let top = null;
  for (const [i, x] of line.entries()) {
    const { drops } = express(x.tree, bench.heard), all = [x.judged];
    // (A drop that is cut off by the end is the end.)
    for (let k = 1; k < drops.length && all.length <= DROPS; k++) { const { judged, l, score } = bench.tried(x.tree, k); if (l.length > 5 * score.n * score.pace.step) all.push(judged); yield { stage: "listening", x, best, part: (i + k / drops.length) / line.length }; }
    x.drops = all; const each = all.map((j) => j.quality); x.whole = verdict(x) ** 0.3 * (each.reduce((a, b) => a + b, 0) / each.length) ** 0.35 * Math.min(...each) ** 0.35;
    if (!top || x.whole > top.whole) top = x;
  }
  return top;
}

/** How much work a song of so many seconds is worth: readings and renderings. */
export const worth = (seconds) => ({ budget: Math.round(Math.max(700, Math.min(3600, 18 * seconds))), renders: Math.round(Math.max(4, Math.min(14, seconds / 13))) });
/** The `n`-th remix of a run nobody listens to, each from another corner of what was found: `{ best, archive, heard }`. */
export function* unassisted(bench, n, { likes = PRIOR, weigh = null, seconds = bench.heard.frames / 48000 } = {}) {
  const run = Math.floor((n - 1) / CORNERS), spot = (n - 1) % CORNERS, { budget, renders } = worth(seconds);
  const work = searching(bench.heard, { seed: run + 1, budget, likes, weigh }); let archive;
  for (;;) { const { done, value } = work.next(); if (done) { archive = value; break; } yield { stage: "breeding", part: value }; }
  const corners = archive.corners(CORNERS), corner = corners[spot % corners.length], trial = contest(bench, archive, corner, corners.filter((c) => c !== corner), { budget: renders, seed: n, likes });
  for (;;) { const { done, value } = trial.next(); if (done) { const best = yield* through(bench, value.best, value.heard); return { ...value, best, archive, corner }; } yield { stage: "listening", ...value }; }
}
