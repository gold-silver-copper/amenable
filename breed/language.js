// A small typed language, whatever it is about. A grammar says of each type which words make one and of what types their inputs are:
//
//   { Knife: { go: [], then: ["Knife", "Knife"] }, Times: [2, 3, 4] }
//
// A tree is `["then", ["go"], ["go"]]`, or for a type that is a list, one of the list. Whatever is grown, changed or crossed here has the type it
// should: there is no tree that means nothing, so a search need not throw any away.

/** How deep a tree grows before only what ends it is asked for, where nothing else is said. */
const DEEP = 9;

export class Language {
  /** `depths` says of some types how deep one of them grows, wherever it stands. */
  constructor(grammar, depths = {}) {
    this.grammar = grammar; this.depths = depths; this.low = new Map();
    // How deep the shallowest tree of each type is: so that growing always ends.
    for (const type in grammar) this.low.set(type, Array.isArray(grammar[type]) ? 0 : Infinity);
    for (let moved = true; moved;) {
      moved = false;
      for (const [type, words] of Object.entries(grammar)) if (!Array.isArray(words)) {
        const least = Math.min(...Object.values(words).map((inputs) => this.deep(inputs)));
        if (least < this.low.get(type)) { this.low.set(type, least); moved = true; }
      }
    }
    for (const [type, deep] of this.low) if (deep === Infinity) throw new RangeError(`a ${type} would never end`);
  }
  deep(inputs) { return 1 + Math.max(-1, ...inputs.map((t) => { if (!this.low.has(t)) throw new RangeError(`no type "${t}"`); return this.low.get(t); })); }

  /** What stands in the text of taste for a choice: a type and what was chosen. */
  static choice(type, node) { return `${type}:${Array.isArray(node) ? node[0] : node}`; }
  /** One of what a type can be, as likely as `likes` says: by its choice, 1 for what it does not know. */
  chosen(type, all, rand, likes) {
    const much = all.map((x) => Math.max(0, likes?.[`${type}:${x}`] ?? 1)), sum = much.reduce((a, b) => a + b, 0);
    let at = rand() * sum;
    for (let i = 0; i < all.length; i++) if ((at -= much[i]) < 0) return all[i];
    return all.at(-1);
  }
  /** A tree of a type that nobody has grown before. */
  grow(type, rand, likes = null, deep = this.depths[type] ?? DEEP) {
    const words = this.grammar[type];
    if (Array.isArray(words)) return this.chosen(type, words, rand, likes);
    const names = Object.keys(words), least = this.low.get(type), short = names.filter((w) => this.deep(words[w]) <= Math.max(least, deep));
    const word = this.chosen(type, short, rand, likes);
    return [word, ...words[word].map((t) => this.grow(t, rand, likes, t === type ? deep - 1 : this.depths[t] ?? deep - 1))];
  }
  /** What is wrong with a tree, in words, or nothing. */
  wrong(type, tree, at = type) {
    const words = this.grammar[type];
    if (!words) return `no type "${type}"`;
    if (Array.isArray(words)) return words.includes(tree) ? "" : `${at}: ${JSON.stringify(tree)} is no ${type}`;
    if (!Array.isArray(tree) || !Object.hasOwn(words, tree[0])) return `${at}: ${JSON.stringify(tree)?.slice(0, 60)} is no ${type}`;
    const inputs = words[tree[0]];
    if (tree.length !== inputs.length + 1) return `${at}: "${tree[0]}" wants ${inputs.length} inputs`;
    for (let i = 0; i < inputs.length; i++) { const no = this.wrong(inputs[i], tree[i + 1], `${at}.${tree[0]}`); if (no) return no; }
    return "";
  }
  /** Every place in a tree: `{ type, node, path }`, the root first. `free(path)` says whether it may be touched; what lies under a place that may not may not either. */
  places(type, tree, free = () => true, path = [], out = []) {
    if (path.length && !free(path)) return out;
    out.push({ type, node: tree, path });
    const words = this.grammar[type];
    if (!Array.isArray(words)) words[tree[0]].forEach((t, i) => this.places(t, tree[i + 1], free, [...path, i + 1], out));
    return out;
  }
  /** The choices in a tree, by how often each is made. */
  choices(type, tree) {
    const out = {};
    for (const { type: t, node } of this.places(type, tree)) { const c = Language.choice(t, node); out[c] = (out[c] ?? 0) + 1; }
    return out;
  }
}

/** A tree with something else at a path. */
export function put(tree, path, node) {
  if (!path.length) return node;
  const [i, ...rest] = path;
  return tree.map((x, k) => (k === i ? put(x, rest, node) : x));
}
export const at = (tree, path) => path.reduce((x, i) => x[i], tree);

/** How a tree is changed. Each takes the language, the type and the tree, chance, and `{ free, likes, other }`, and gives a tree of the same type (it may be the same one). */
export const CHANGES = {
  /** One word for another, and what fits of its inputs stays. */
  word(lang, type, tree, rand, { free, likes }) {
    const all = lang.places(type, tree, free).slice(1), spot = rand.pick(all);
    if (!spot) return tree;
    const words = lang.grammar[spot.type];
    if (Array.isArray(words)) {
      const rest = words.filter((x) => x !== spot.node);
      return rest.length ? put(tree, spot.path, lang.chosen(spot.type, rest, rand, likes)) : tree;
    }
    const rest = Object.keys(words).filter((w) => w !== spot.node[0]);
    if (!rest.length) return tree;
    const word = lang.chosen(spot.type, rest, rand, likes), had = words[spot.node[0]].map((t, i) => [t, spot.node[i + 1]]);
    return put(tree, spot.path, [word, ...words[word].map((t) => { const k = had.findIndex(([x]) => x === t); return k < 0 ? lang.grow(t, rand, likes, 1) : had.splice(k, 1)[0][1]; })]);
  },
  /** A branch grown anew. */
  branch(lang, type, tree, rand, { free, likes }) {
    const all = lang.places(type, tree, free).slice(1).filter(({ type: t }) => !Array.isArray(lang.grammar[t])), spot = rand.pick(all);
    return spot ? put(tree, spot.path, lang.grow(spot.type, rand, likes)) : tree;
  },
  /** Something wrapped round what is there: `at(last, roll, IT)`. */
  wrap(lang, type, tree, rand, { free, likes }) {
    const can = (t) => Object.keys(lang.grammar[t]).filter((w) => lang.grammar[t][w].includes(t));
    const all = lang.places(type, tree, free).slice(1).filter(({ type: t }) => !Array.isArray(lang.grammar[t]) && can(t).length), spot = rand.pick(all);
    if (!spot) return tree;
    const word = lang.chosen(spot.type, can(spot.type), rand, likes), inputs = lang.grammar[spot.type][word], own = rand.pick(inputs.flatMap((t, i) => (t === spot.type ? [i] : [])));
    return put(tree, spot.path, [word, ...inputs.map((t, i) => (i === own ? spot.node : lang.grow(t, rand, likes, 1)))]);
  },
  /** What is round something taken away. */
  bare(lang, type, tree, rand, { free }) {
    const all = lang.places(type, tree, free).slice(1).flatMap((p) => (Array.isArray(lang.grammar[p.type]) ? [] : lang.grammar[p.type][p.node[0]].flatMap((t, i) => (t === p.type ? [{ path: p.path, node: p.node[i + 1] }] : [])))), spot = rand.pick(all);
    return spot ? put(tree, spot.path, spot.node) : tree;
  },
  /** A branch of its own that stands somewhere else too. */
  again(lang, type, tree, rand, { free }) {
    const all = lang.places(type, tree, free).slice(1).filter(({ type: t }) => !Array.isArray(lang.grammar[t])), to = rand.pick(all);
    // (Not into itself or out of itself: it would only grow.)
    const apart = (a, b) => a.some((x, i) => i < b.length && x !== b[i]), from = to && rand.pick(all.filter((p) => p.type === to.type && apart(p.path, to.path)));
    return from ? put(tree, to.path, from.node) : tree;
  },
  /** A branch of somebody else's. */
  cross(lang, type, tree, rand, { free, other }) {
    if (!other) return tree;
    const theirs = lang.places(type, other).slice(1), to = rand.pick(lang.places(type, tree, free).slice(1).filter(({ type: t }) => !Array.isArray(lang.grammar[t])));
    const from = to && rand.pick(theirs.filter((p) => p.type === to.type));
    return from ? put(tree, to.path, from.node) : tree;
  },
  /** Each input of the root from one of the two. */
  mix(lang, type, tree, rand, { free, other }) {
    return other && other[0] === tree[0] ? tree.map((x, i) => (i && free([i]) && rand() < 0.5 ? other[i] : x)) : tree;
  },
};

/** How large a tree is, in words. */
export const size = (tree) => (Array.isArray(tree) ? tree.reduce((n, x, i) => n + (i ? size(x) : 1), 0) : 1);
/** As somebody would write it: `at(last, roll(4), go)`. */
export const say = (tree) => (!Array.isArray(tree) ? String(tree) : tree.length === 1 ? tree[0] : `${tree[0]}(${tree.slice(1).map(say).join(", ")})`);
/** How far apart two trees are, 0 to 1: what choices one makes that the other does not. */
export function apart(a, b) {
  let [same, all] = [0, 0];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[k] ?? 0, y = b[k] ?? 0; same += Math.min(x, y); all += Math.max(x, y); }
  return all ? 1 - same / all : 0;
}
