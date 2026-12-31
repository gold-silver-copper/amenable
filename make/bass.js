// A bass grown from the song: one turn of its lowest note, and one of a vowel, each as it begins and as it ends, are the waves it is made of. Under them goes a sine, for
// what a small loudspeaker leaves out is what a floor feels.

import { Svf, clamp, hz, keep, on, sine, soft } from "../players/dsp.js";
import { RATE } from "../net/file.js";
import { partials } from "./held.js";

const TURN = 1024;
/** One turn of a wave with these partials. */
function turned(strong, tilt) {
  const out = new Float32Array(TURN + 1);
  for (let k = 1; k < strong.length; k++) for (let i = 0; i <= TURN; i++) out[i] += strong[k] * k ** tilt * Math.sin((2 * Math.PI * k * i) / TURN + 0.7 * k * k);
  let top = 1e-9;
  for (const x of out) top = Math.max(top, Math.abs(x));
  return out.map((x) => x / top);
}
/** The note of a low sound, in Hz, or 0: how long it takes to be itself again. */
function lowest(stems, a) {
  const by = 8, n = Math.floor(Math.min(a.n, 0.3 * RATE) / by), [l, r] = stems.cut(a.part, a.at, n * by), x = Float64Array.from({ length: n }, (_, i) => { let s = 0; for (let k = 0; k < by; k++) s += l[i * by + k] + r[i * by + k]; return s / by; });
  let [best, lag] = [0.55, 0];
  for (let d = 28; d < 170 && d < n / 2; d++) { let [xy, xx, yy] = [0, 0, 0]; for (let i = 0; i + d < n; i++) { xy += x[i] * x[i + d]; xx += x[i] ** 2; yy += x[i + d] ** 2; } const y = xx && yy ? xy / Math.sqrt(xx * yy) - 0.0004 * d : 0; if (y > best) { best = y; lag = d; } }
  return lag ? RATE / by / lag : 0;
}

/** What it is grown from: `{ low, throat, atoms }`, each a pair of waves; where the song has neither, a bass as they all have. */
export function seeds(heard, rand, { ban, favour }) {
  const { atoms, stems, keys } = heard, by = (a) => a.loud * 0.05 + a.n / RATE + (favour.has(a.id) ? 5 : 0), own = [], may = (kinds) => atoms.filter((a) => kinds.includes(a.kind) && !ban.has(a.id) && a.n > 0.12 * RATE).map((a) => ({ a, good: by(a) + 0.8 * rand() })).sort((x, y) => y.good - x.good).slice(0, 8).map(({ a }) => a);
  let low = null, throat = null;
  for (const a of may(["low"])) { const f = lowest(stems, a); if (f) { const [p, q] = partials(stems, a, f); p[1] = Math.max(p[1], 0.8); q[1] = Math.max(q[1], 0.8); low = [turned(p, 0), turned(q, 0.1)]; own.push(a.id); break; } }
  for (const a of may(["vowel", "note"])) if (a.midi !== null) { const [p, q] = partials(stems, a, hz(a.midi + keys.tuning)); throat = [turned(p, 0.15), turned(q, 0.25)]; own.push(a.id); break; }
  const plain = [turned(Float64Array.from({ length: 13 }, (_, k) => (k ? 1 / k : 0)), 0), turned(Float64Array.from({ length: 13 }, (_, k) => (k % 2 ? 1 / k : 0)), 0)];
  return { low: low ?? plain, throat: throat ?? low ?? plain, atoms: own };
}

/** The basses there are: how many of its wave and how far apart, how much of the singer's throat is in it, how hard it is driven, its filter shut and open (Hz) and how that goes (`falls` in seconds, or `turns` a beat), how much sine is under it, how long a note rings. */
export const BASSES = {
  deep: { many: 1, apart: 0, throat: 0, drive: 1.6, shut: 110, open: 520, falls: 0.12, sub: 1, rings: 1.4 },
  reese: { many: 3, apart: 0.008, throat: 0.25, drive: 2.6, shut: 260, open: 1500, falls: 0, slow: 0.23, sub: 0.7, rings: 9 },
  growl: { many: 2, apart: 0.006, throat: 0.9, drive: 4.2, shut: 220, open: 4200, falls: 0, turns: 2, res: 1.7, sub: 0.75, rings: 9 },
  run: { many: 1, apart: 0, throat: 0.35, drive: 2.8, shut: 180, open: 2600, falls: 0.09, sub: 0.8, rings: 0.5 },
  torn: { many: 3, apart: 0.012, throat: 0.7, drive: 6.5, shut: 420, open: 5200, falls: 0.3, res: 1.3, sub: 0.7, rings: 2 },
};

/** Whoever plays it: one note at a time, `{ f, n, midi, kind, slide, vel, heat }`, `midi` as it is heard. */
export class Bass {
  constructor({ low, throat }, beat) {
    Object.assign(this, { low, throat, beat, f: 50, to: 50, amp: 0, env: 0, t: 0, left: 0, e: null, turns: new Float64Array(4), under: 0, filters: [new Svf(RATE), new Svf(RATE)], floor: new Svf(RATE, 32), side: new Svf(RATE, 160), last: 0 });
  }
  note(e) { this.to = hz(e.midi); if (!e.slide || this.amp < 0.02) this.f = this.to; if (!e.slide) this.env = 1; this.e = e; this.is = BASSES[e.kind]; this.t = 0; this.left = e.n; }
  /** Adds its next frames to l and r, from one to another. */
  run(l, r, from, end) {
    const { e, is, low, throat, turns, filters: [a, b], floor, side } = this;
    if (!e || (this.left <= 0 && this.amp < 1e-4)) return;
    const glide = keep(0.03, RATE), fall = is.falls ? keep(is.falls, RATE) : 1, gone = keep(is.rings / 3, RATE), wave = (w, p, x) => { const i = p * TURN, k = i | 0, u = i - k, [y, z] = w, c = y[k] + (y[k + 1] - y[k]) * u; return c + (z[k] + (z[k + 1] - z[k]) * u - c) * x; };
    let { f, amp, env, under, rung = 1 } = this;
    if (this.t === 0 && !e.slide) rung = 1;
    for (let i = from; i < end; i++) {
      if (!(this.t & 31)) {
        const beats = (e.f + this.t) / this.beat, moved = is.turns ? 0.5 - 0.5 * sine(beats * (e.turns ?? is.turns) + 0.25) : is.slow ? 0.5 + 0.5 * sine(beats * is.slow) : env;
        this.moved = moved; a.set(clamp(is.shut * (is.open / is.shut) ** (moved * (0.45 + 0.55 * e.heat)), 40, 12000), is.res ?? 1); b.match(a);
      }
      this.t++; this.left--;
      const want = this.left > 0 ? e.vel * rung : 0;
      amp += (want - amp) * (want > amp ? 0.01 : 0.004); env *= fall; rung *= gone;
      f = this.to + (f - this.to) * glide;
      let [x, y] = [0, 0];
      for (let k = 0; k < is.many; k++) {
        const p = (turns[k] = on(turns[k], (f * (1 + is.apart * (k - (is.many - 1) / 2))) / RATE)), z = wave(low, p, this.moved) * (1 - is.throat) + wave(throat, p, this.moved) * is.throat;
        if (is.many === 1 || k !== 0) x += z; if (is.many === 1 || k !== is.many - 1) y += z;
      }
      const g = is.many > 1 ? 1 / Math.sqrt(is.many - 1) : 1;
      x = a.run(soft(x * g * is.drive)); y = b.run(soft(y * g * is.drive));
      // (Under 160 Hz both sides are one, and all of it is over 32.)
      side.run((x - y) * 0.5);
      under = on(under, f / RATE);
      floor.run((x + y) * 0.32 + sine(under) * is.sub * 0.8);
      const mid = floor.high * amp, wide = side.high * 0.6 * amp;
      l[i] += mid + wide; r[i] += mid - wide;
    }
    Object.assign(this, { f, amp, env, under, rung });
  }
}
