// The search with a listener in it. A litter is a few remixes that can be heard against each other: all at one pace, all eight bars, all on the beat together. What he keeps has the next litter; and one in each
// is a stranger, so that he is not only given what he knows.

import { CHANGES, put } from "./language.js";
import { LANG, free } from "./words.js";
import { child, one, searching, unlike, verdict } from "./search.js";
import { random } from "../sound/random.js";

/** How many are read for each that is heard, and how often one the critic throws out is made good. */
const READ = 26, AGAIN = 3;
/** What the critic lets pass. */
const PASSES = 0.3;

/** `n` that are good by `weigh` and unlike each other and those before them. */
function chosen(all, n, weigh, before = []) {
  const out = [], left = new Set(all);
  while (out.length < n && left.size) { let [best, top] = [null, -Infinity]; for (const x of left) { const y = weigh(x) * (0.25 + Math.min(1, ...[...out, ...before].map((o) => unlike(x, o)))); if (y > top) { top = y; best = x; } } out.push(best); left.delete(best); }
  return out;
}

export class Breeder {
  /** `bench` renders, `taste` is his who listens; `seed` is chance. */
  constructor(bench, taste, seed = 1) { Object.assign(this, { bench, taste, seed, rand: random(`breeder ${seed}`), born: 0, known: new Map(), pace: "near", archive: null }); }
  /** Reads through what there could be, for the first litter and for its strangers. */
  *begin(budget = 420) {
    const work = searching(this.bench.heard, { seed: this.seed, budget, likes: this.taste.likes, weigh: this.taste.weigh });
    for (;;) { const { done, value } = work.next(); if (done) { this.archive = value; return value; } yield value; }
  }
  named(x) { x.id ??= ++this.born; this.known.set(x.id, x); return x; }
  /** Somebody out of the archive: whom he comes of there nobody has heard. */
  stranger(x) { return this.paced({ ...x, from: [], by: "grown" }); }
  /** The same at another pace: whoever is heard together goes together. */
  paced(x) { return x.tree[1] === this.pace ? x : one(put(x.tree, [1], this.pace), this.bench.heard, x.from, x.by); }
  /** Has one rendered and listened to; if the critic throws it out, a child of it, or whoever is next in `line`. What was thrown out, and why, is told. */
  *passed(x, line, locked, tell) {
    let best = null;
    for (let i = 0; i < AGAIN; i++) {
      const tried = this.bench.tried(x.tree); x.judged = tried.judged; x.sound = tried;
      if (!best || verdict(x) > verdict(best)) { if (best) best.sound = null; best = x; } else x.sound = null;
      if (verdict(x) >= PASSES) break;
      tell?.(x.judged.said);
      yield null;
      const next = line.shift() ?? (() => { const c = child(best, this.rand, { likes: this.taste.likes, locked, times: 2 }); return one(c.tree, this.bench.heard, best.from, c.by.join()); })();
      x = this.paced(next);
    }
    return this.named(best);
  }
  /**
   * The next litter, one at a time as they are ready: `{ ready: x }`, or null while it works. `kept` are those he kept of the last; `locked` parts stay as the first of them has them. `tell(why)` hears what the critic threw out.
   */
  *next({ kept = [], thrown = [], locked = [], many = 4, tell } = {}) {
    const { rand, taste, bench } = this, before = [...this.known.values()].slice(-24), weigh = taste.weigh;
    if (!this.archive) yield* this.begin();
    // (Whoever kept nothing is given another pace.)
    if (kept.length) this.pace = kept[0].tree[1]; else if (this.known.size) this.pace = { near: "over", over: "far", far: "near" }[this.pace];
    let line;
    if (!kept.length) line = chosen(this.archive.all, many * 3, weigh, before).map((x) => this.stranger(x));
    else {
      const all = [], strangers = this.archive.all, lock = locked.length && free(locked), held = (tree) => (lock ? tree.map((x, i) => (i && !lock([i]) ? kept[0].tree[i] : x)) : tree);
      for (let i = 0; i < READ * many; i++) {
        const parent = locked.length ? kept[0] : rand.pick(kept), other = kept.length > 1 ? rand.pick(kept.filter((k) => k !== parent)) : rand.pick(strangers), crosses = kept.length > 1 && rand.chance(0.6);
        let tree = parent.tree, by = [];
        if (crosses) { tree = CHANGES.mix(LANG, "Remix", tree, rand, { free: free(locked), other: other.tree }); if (tree !== parent.tree) by.push("mix"); }
        const c = child({ tree }, rand, { likes: taste.likes, other, locked, times: crosses ? rand.pick(0, 1) : rand.pick(1, 2, 3, 4) }); by.push(...c.by);
        if (!by.length) continue;
        const x = one(put(held(c.tree), [1], this.pace), bench.heard, crosses ? [parent, other] : [parent], by.join());
        // (A child that sounds like its parent is no answer, and one like what was thrown out is a wrong one.)
        if (unlike(x, parent) > 0.12 && thrown.every((t) => unlike(x, t) > 0.2)) all.push(x);
      }
      line = chosen(all, many * 3, weigh, [...kept, ...before.slice(-8)]);
      if (!locked.length) { const far = chosen(strangers, 1, weigh, before)[0]; if (far) line.splice(many - 1, 0, this.stranger(far)); }
    }
    const rest = line.slice(many);
    for (const x of line.slice(0, many)) { const work = this.passed(x, rest, locked, tell); for (;;) { const { done, value } = work.next(); if (done) { yield { ready: value }; break; } yield null; } }
  }
}
