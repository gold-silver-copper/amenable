// Chance from a seed, kept in the state it is given: so that who goes back in a performance has his luck back too.

function hash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) | 0;
}

export class Luck {
  /** `state.luck` is where it stands; `seed`, if given, sets it there. */
  constructor(state, seed) { this.state = state; if (seed !== undefined) state.luck = hash(String(seed)); }
  /** 0 to 1. */
  next() {
    const a = (this.state.luck = (this.state.luck + 0x6d2b79f5) | 0);
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  chance(p) { return this.next() < p; }
  between(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  pick(...all) { const from = all.length === 1 && Array.isArray(all[0]) ? all[0] : all; return from[Math.floor(this.next() * from.length)]; }
  shuffle(all) {
    const out = [...all];
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }
  /** One of `[what, how gladly]`. */
  weighed(all) {
    let sum = 0;
    for (const [, w] of all) sum += Math.max(0, w);
    let x = this.next() * sum;
    for (const [what, w] of all) { x -= Math.max(0, w); if (x < 0) return what; }
    return all.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  }
}
