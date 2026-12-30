// A recording being played: at any speed and either way round, let in and out so
// that it does not click; and where a kit stands between the two microphones.

import { clamp, keep, sine } from "./dsp.js";

/** Two sides of nothing yet. */
const pair = (n) => [new Float32Array(n), new Float32Array(n)];

/** A sound `t` of the way from its sample `k` to the next, by the four about it. */
export function between(x, k, t) {
  const a = x[k ? k - 1 : 0], b = x[k], c = x[k + 1], d = x[k + 2 < x.length ? k + 2 : k + 1];
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}
/** The same for a grain, by two; or, crushed, the last sample there is. */
const read = (x, p, crush) => { const k = crush > 1 ? Math.floor(p / crush) * crush : p | 0; return crush > 1 ? x[k] : x[k] + (x[k + 1] - x[k]) * (p - k); };

/**
 * A recording being played: from a sample `at`, any speed and either way round,
 * for so many `frames`, let in over `into` of them and out over `edge`, after
 * `wait`. One that `strikes` is not let in: only the step it would begin with is taken off it. A tape may be
 * crushed (every so many samples one) or slowed at the same pitch, and `goes` says how much of it has gone by after so many frames,
 * where that is not as many. Each sample follows from how far in it is and nothing else, so it can be begun `in` the middle.
 */
export class Playing {
  constructor([l, r = l], { at, step, gain, side = 0, frames, into = 0, edge, strikes = false, crush = 1, slow = 1, grain, goes = null, wait = 0, in: i = -wait, tint = 0, send = 0 }) {
    Object.assign(this, { l, r, at, step, gl: gain * Math.min(1, 1 - side), gr: gain * Math.min(1, 1 + side), frames, into, edge, strikes, crush, slow, grain, goes, i, tint, send });
    // What lies under its top on either side; how much a hand on it has left of it, and leaves each sample.
    this.a = this.b = 0; this.left = this.leaves = 1;
    // The step it would begin with.
    const first = Math.floor(at / crush) * crush; this.u = strikes ? l[first] : 0; this.v = strikes ? r[first] : 0;
  }
  /** Adds itself to L and R, and what the room hears of it to `x`, `y`. Says whether there is more. */
  run(L, R, from, to, x, y) {
    const silent = clamp(-this.i, 0, to - from);
    this.i += silent;
    const { l, r, at, step, gl, gr, frames, into, edge, strikes, crush, slow, grain, goes, send, leaves } = this, last = l.length - 2;
    if (step === 1 && crush === 1 && slow === 1 && !goes && this.i >= into) return this.plain(L, R, from + silent, to, x, y);
    let { i, left } = this;
    for (let n = from + silent; n < to; n++, i++) {
      if (i >= frames) return false;
      const t = goes ? goes(i) : i;
      let [u, v] = [0, 0];
      if (slow !== 1) {
        // Two grains that hand over to each other, and one hears it.
        const half = grain / 2;
        for (let g = 0; g < 2; g++) {
          const s = t + g * half, k = Math.floor(s / grain), z = s - k * grain, p = at + (((k * grain - g * half) / slow) + z) * step;
          if (p < 0 || p > last) continue;
          const much = 0.5 - 0.5 * sine(z / grain + 0.25);
          u += read(l, p, crush) * much; v += read(r, p, crush) * much;
        }
      } else {
        const p = at + t * step;
        if (p < 0 || p > last) return false;
        const k = crush > 1 ? Math.floor(p / crush) * crush : p | 0;
        // (Between two samples by four: by those two alone a cymbal would lose its top.)
        if (crush > 1) { u = l[k]; v = r[k]; } else { u = between(l, k, p - k); v = between(r, k, p - k); }
      }
      if (i < into) {
        const a = i / into;
        if (strikes) { u -= this.u * (1 - a); v -= this.v * (1 - a); } else { u *= a; v *= a; }
      }
      const e = (left *= leaves) * (frames - i < edge ? (frames - i) / edge : 1);
      u *= gl * e; v *= gr * e;
      L[n] += u; R[n] += v;
      if (send) { x[n] += u * send; y[n] += v * send; }
    }
    this.i = i; this.left = left;
    return left > 1e-4 && i < frames;
  }
  /** As it was made, which most are: it begins with its own attack, and no two are quite as bright (`tint`). Nearly all the work there is, so nothing else is asked. */
  plain(L, R, from, to, x, y) {
    const { l, r, gl, gr, frames, edge, tint, send, leaves } = this, out = frames - this.i - edge;
    let { a, b, left } = this, at = this.at + this.i;
    const end = Math.min(to, from + l.length - at, from + frames - this.i);
    for (let n = from; n < end; n++, at++) {
      a += (l[at] - a) * 0.35; b += (r[at] - b) * 0.35; left *= leaves;
      const e = n - from > out ? (left * (out + edge - n + from)) / edge : left, u = (l[at] + tint * (l[at] - a)) * gl * e, v = (r[at] + tint * (r[at] - b)) * gr * e;
      L[n] += u; R[n] += v;
      if (send) { x[n] += u * send; y[n] += v * send; }
    }
    this.a = a; this.b = b; this.left = left; this.i += to - from;
    return at < l.length && left > 1e-4 && this.i < frames;
  }
  /** A hand, a pedal or a beater on it: out of the way in `s` seconds. */
  stop(rate, s) { this.leaves = Math.min(this.leaves, keep(s / 3, rate)); }
}

/** A record's kit stands in front of one, not around: the two sides brought to `wide` of what they do not share, and to less and less of it under 350 Hz. What both share is left as it was. */
export class Front {
  constructor(rate, wide) { this.wide = wide / 2; this.a = 1 - Math.exp((-2 * Math.PI * 350) / rate); this.u = this.v = 0; }
  run(l, r, n) {
    const { a, wide } = this;
    let { u, v } = this;
    for (let i = 0; i < n; i++) {
      const mid = 0.5 * (l[i] + r[i]), side = wide * (l[i] - r[i]);
      u += (side - u) * a; const once = side - u;
      v += (once - v) * a;
      l[i] = mid + once - v; r[i] = mid - once + v;
    }
    this.u = Math.abs(u) < 1e-12 ? 0 : u; this.v = Math.abs(v) < 1e-12 ? 0 : v;
  }
}
