// The 808: one line at a time.

import { HOLE, Svf, clamp, hz, keep, player, sine, soft } from "./dsp.js";

/** Clipped, and more and more of it folded over instead. */
const torn = (x, fold) => { const s = soft(x); return fold ? s + (sine(x * 0.24 + 8) - s) * fold : s; };

/** How far over its pitch a loud 808 begins: some 20 cents. */
const SIGH = 0.012;

/**
 * The 808: one long sine, driven until a telephone can hear it. A note marked
 * `~` slides into the next, which is not struck again.
 */
export const sub808 = ({ drive = 2.2, ring = 1.1, glide = 0.06, grit = 1, ...strip } = {}) => player(({ rate }) => {
  let [turns, f, to, amp, level, left, t, bend, tied] = [0, 50, 50, 0, 0, 0, 1, null, false];
  const move = keep(glide, rate);
  const [fade, die] = [keep(0.014, rate), keep(ring, rate)];
  const high = new Svf(rate, 105, 0.8), low = new Svf(rate, 1900, 0.6), seen = { pitch: 0 };
  let tick = 0;
  return {
    seen,
    note(e) {
      const target = hz(e.midi);
      // (A note that ends just now is not over yet: the next is slid into. Only after a hole is it struck.)
      if (!tied || left < -HOLE * rate) { f = target; level = e.vel; t = 0; if (amp < 0.02) turns = 0; }
      to = target; left = e.n; tied = !!e.slide;
      bend = e.bend ? { from: target, to: target * 2 ** (e.bend / 12), n: e.n, i: 0 } : null;
    },
    run(L, R, from, end) {
      if (left <= 0 && amp < 1e-5) return;
      for (let i = from; i < end; i++) {
        if (bend) {
          const x = clamp((bend.i++ / bend.n - 0.2) / 0.55, 0, 1);
          to = bend.from + (bend.to - bend.from) * x * x * (3 - 2 * x);
        }
        f = to + (f - to) * move;
        const s = t++ / rate;
        // As the circuit has it: over an octave up for some 6 ms, not a slide; and its pitch
        // sinks with its strength, a sigh (Werner, Abel & Smith, DAFx 2014, on the TR-808).
        const up = s < 0.0055 ? 1.35 : 1.35 * Math.exp(-(s - 0.0055) / 0.0022);
        turns += (f * (1 + up + SIGH * amp * amp)) / rate;
        if (turns > 1) turns -= 1;
        level *= die;
        const want = left-- > 0 ? level : 0;
        amp = want + (amp - want) * (want > amp ? 0.98 : fade);
        const x = sine(turns);
        // Its floor stays a sine; beside it the same sine torn, without its bottom.
        const y = torn((x + 0.3 * x * x) * drive * (0.4 + 0.6 * amp) * 1.8, 0.35);
        high.run(y); low.run(high.high);
        // (The pulse that strikes it lasts 1 ms, and some of it is heard.)
        if (s < 0.004) tick += ((s < 0.001 ? level : 0) - tick) * 0.35; else tick = 0;
        const z = (soft(x * 1.35) * 0.82 + low.low * grit) * amp + tick * 0.45;
        L[i] += z; R[i] += z;
      }
      seen.pitch = 69 + 12 * Math.log2(f / 440);
    },
  };
}, { octave: 1, level: -3, ...strip });
