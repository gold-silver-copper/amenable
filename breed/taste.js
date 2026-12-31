// What somebody likes, as far as his choices tell: how much each word of the language and each behaviour speaks for a remix being kept. It is one small model (logistic, kept near nothing until he has said much), and it is used
// twice: to put first what he will like, and to make the words he likes likelier in all that is grown from then on, for this song and the next.

import { BEHAVIOURS } from "./critic.js";
import { LANG, PRIOR } from "./words.js";

/** How far one choice moves it, and how much of itself it keeps each time. */
const STEP = 0.35, KEEPS = 0.995;
const sigmoid = (x) => 1 / (1 + Math.exp(-x));

export class Taste {
  constructor(said = null) { this.words = { ...(said?.words ?? {}) }; this.ways = { ...(said?.ways ?? {}) }; this.many = said?.many ?? 0; }
  /** What of a remix it looks at: which words are in it, and what it is like. */
  static looks({ choices, read }) { return { words: Object.keys(choices), ways: BEHAVIOURS.map((k) => [k, 2 * read[k] - 1]) }; }
  /** How much it speaks for a remix. */
  speaks(x) { const { words, ways } = Taste.looks(x); let s = 0; for (const w of words) s += this.words[w] ?? 0; s /= Math.sqrt(words.length || 1) / 3; for (const [k, v] of ways) s += (this.ways[k] ?? 0) * v; return s; }
  fire(x) { return sigmoid(this.speaks(x)); }
  /** He has heard these together, and `kept` some of them. What they all have in common tells nothing. */
  learn(litter, kept) {
    if (litter.length < 1) return;
    const common = new Set(litter.length > 1 ? Object.keys(litter[0].choices).filter((w) => litter.every((x) => w in x.choices)) : []);
    for (const k of Object.keys(this.words)) { this.words[k] *= KEEPS; if (Math.abs(this.words[k]) < 1e-3) delete this.words[k]; }
    for (const x of litter) {
      const off = (kept.includes(x) ? 1 : 0) - this.fire(x), { words, ways } = Taste.looks(x), own = words.filter((w) => !common.has(w)), by = (STEP * off * 3) / Math.sqrt(own.length || 1);
      for (const w of own) this.words[w] = Math.max(-1.5, Math.min(1.5, (this.words[w] ?? 0) + by));
      for (const [k, v] of ways) this.ways[k] = Math.max(-2, Math.min(2, (this.ways[k] ?? 0) + STEP * off * v));
    }
    this.many++;
  }
  /** How likely each word is for him. */
  get likes() { const out = { ...PRIOR }; for (const [w, v] of Object.entries(this.words)) out[w] = (out[w] ?? 1) * Math.exp(1.3 * v); return out; }
  /** How good one is for him: what the critic says, and more and more of what he has said himself. */
  weigh = (x) => { const trust = Math.min(0.6, this.many / 12); return x.read.quality ** (1 - 0.5 * trust) * (1 - trust + 2 * trust * this.fire(x)); };
  /** In words: what he has kept most, and what he has thrown out. */
  get told() {
    const all = Object.entries(this.words).filter(([, v]) => Math.abs(v) > 0.12).sort((a, b) => b[1] - a[1]), name = ([w]) => w.split(":")[1];
    return { likes: all.filter(([, v]) => v > 0).slice(0, 5).map(name), not: all.filter(([, v]) => v < 0).slice(-4).reverse().map(name) };
  }
  toJSON() { return { words: Object.fromEntries(Object.entries(this.words).map(([k, v]) => [k, +v.toFixed(3)])), ways: Object.fromEntries(Object.entries(this.ways).map(([k, v]) => [k, +v.toFixed(3)])), many: this.many }; }
  /** One that was kept somewhere, if it can be read; and else one that knows nothing. */
  static from(text) {
    try { const x = JSON.parse(text), known = (k) => { const [type, word] = k.split(":"), g = LANG.grammar[type]; return g && (Array.isArray(g) ? g.some((y) => String(y) === word) : word in g); }, ok = (o) => Object.fromEntries(Object.entries(o ?? {}).filter(([, v]) => Number.isFinite(v))); return new Taste({ words: Object.fromEntries(Object.entries(ok(x.words)).filter(([k]) => known(k))), ways: ok(x.ways), many: Number.isFinite(x.many) ? x.many : 0 }); } catch { return new Taste(); }
  }
}
