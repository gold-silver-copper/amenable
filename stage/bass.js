// The basses, one line at a time. All are one voice that is asked each time what it is: `808` a long sine that sinks and slides, `reese` three
// saws that beat against each other, `acid` one saw behind a door that shuts, `rust` a sine that is folded until it grinds. Under each lies the same plain sine, in the middle.

import { Svf, hz, keep, on, saw, sine, soft } from "../players/dsp.js";
import { RATE } from "../ears/file.js";

const KINDS = {
  808: { sub: 1, body: 0.5, ring: 1.2, glide: 0.05, rise: 0.002, lets: 0.03 },
  reese: { sub: 0.62, body: 0.95, ring: 9, glide: 0.03, rise: 0.006, lets: 0.02 },
  acid: { sub: 0.5, body: 0.9, ring: 0.7, glide: 0.028, rise: 0.002, lets: 0.012 },
  rust: { sub: 0.6, body: 0.85, ring: 2.2, glide: 0.02, rise: 0.003, lets: 0.015 },
};
/** Over-blown and folded back: a wave that is more than full turns round. */
const folds = (x) => sine(x * 0.25 + 16);

export class Bass {
  constructor() {
    this.kind = "808"; this.k = KINDS[808]; this.f = this.to = 50; this.left = 0; this.t = 0; this.amp = 0; this.level = 0; this.vel = 0; this.open = 0.5; this.drive = 0.5; this.sigh = 0;
    this.fresh = 1; this.p = 0; this.a = 0.1; this.b = 0.4; this.c = 0.7; this.back = 0; this.time = 0;
    this.l = [new Svf(RATE), new Svf(RATE)]; this.r = [new Svf(RATE), new Svf(RATE)]; this.floor = [new Svf(RATE, 95, 0.7), new Svf(RATE, 95, 0.7)]; this.ends = [new Svf(RATE, 5200, 0.6), new Svf(RATE, 5200, 0.6)];
  }
  /** `{ n, midi, vel, kind, slide, open, drive }`: one that slides goes there from the last note and is not struck. */
  note({ n, midi, vel = 1, kind = "808", slide = false, open = 0.5, drive = 0.5 }) {
    const f = hz(midi);
    // (Another voice comes in from nothing, for the one before stops where it is.)
    if (kind !== this.kind) { this.kind = kind; this.k = KINDS[kind]; this.fresh = 0; }
    if (!(slide && this.amp > 0.02)) { this.f = f; this.t = 0; this.level = 1; this.sigh = kind === "808" ? 0.012 : 0; if (this.amp < 0.01) this.p = 0; }
    this.to = f; this.left = n; this.vel = vel; this.open = open; this.drive = drive;
  }
  /** Adds itself to `L` and `R`. */
  run(L, R, from, end) {
    if (this.left <= 0 && this.amp < 1e-5) return;
    const { kind, k, open, drive, vel, l: [l1, l2], r: [r1, r2], floor: [fl, fr], ends: [el, er] } = this, move = keep(k.glide, RATE), die = keep(k.ring, RATE), rise = 1 - keep(k.rise, RATE), lets = 1 - keep(k.lets, RATE), leak = keep(0.07, RATE);
    const come = 1 - keep(0.003, RATE);
    let { fresh, f, to, left, t, amp, level, p, a, b, c, back, sigh } = this;
    for (let i = from; i < end; i++) {
      const s = t / RATE;
      if (!(t & 15)) {
        this.time += 16 / RATE;
        const w = sine(this.time * 0.37), door = kind === "acid" ? 180 + (500 + 5200 * open) * Math.exp(-s / 0.09) : kind === "reese" ? (300 + 2600 * open) * (1 + 0.5 * w) : 500 + 5000 * open, q = kind === "acid" ? 3.2 : 0.9;
        l1.set(door, q); r1.set(door * 1.07, q); l2.set(door * 1.3, 0.7); r2.set(door * 1.4, 0.7);
      }
      f = to + (f - to) * move; level *= die;
      const want = left-- > 0 ? level * vel : 0;
      amp += (want - amp) * (want > amp ? rise : lets);
      // (An 808 is struck over an octave too high for some 6 ms, and its pitch sinks with its strength.)
      const up = kind === "808" ? 1.3 * Math.exp(-Math.max(0, s - 0.004) / 0.0035) : 0, step = (f * (1 + up + sigh * amp)) / RATE;
      sigh *= leak; p = on(p, step); t++;
      const low = sine(p);
      let x, y;
      if (kind === "reese") { a = on(a, step * 1.0075); b = on(b, step * 0.9928); c = on(c, step * 2.011); const u = saw(a, step * 1.0075), v = saw(b, step * 0.9928), w = saw(c, step * 2.011); x = u + 0.4 * v + 0.35 * w; y = v + 0.4 * u - 0.35 * w; }
      else if (kind === "acid") { a = on(a, 2 * step); x = y = saw(a, 2 * step); }
      else if (kind === "rust") { a = on(a, 2.006 * step); back = folds(sine(a + 1 + 0.12 * back) * (0.8 + 2.6 * drive * (0.35 + level))); b = on(b, 3.01 * step); x = back; y = 0.8 * back + 0.3 * sine(b) * back; }
      else { const z = (low + 0.3 * low * low) * (1.4 + 3 * drive); x = y = soft(z); }
      if (kind !== "808") { x = soft(l2.run(l1.run(x * 0.7)) * (1.2 + 2.6 * drive)); y = soft(r2.run(r1.run(y * 0.7)) * (1.2 + 2.6 * drive)); }
      fl.run(el.run(x)); fr.run(er.run(y));
      fresh += (1 - fresh) * come;
      const under = soft(low * 1.3) * 0.85 * k.sub;
      L[i] += (under + fl.high * k.body * 0.55 * fresh) * amp; R[i] += (under + fr.high * k.body * 0.55 * fresh) * amp;
    }
    Object.assign(this, { fresh, f, left, t, amp, level, p, a, b, c, back, sigh });
  }
}
