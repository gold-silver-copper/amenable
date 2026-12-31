// Basses, each one line at a time: the 808 and the reese.

import { HOLE, KNOBS, Svf, asks, clamp, hz, keep, leans, on, player, saw, sine, soft, warmth } from "./dsp.js";

/** How far over its pitch a loud 808 begins: some 20 cents. */
const SIGH = 0.012;

/**
 * The 808: one long sine, driven until a telephone can hear it. A note marked
 * `~` slides into the next, which is not struck again.
 */
export const sub808 = ({ drive = 2.2, ring = 1.1, glide = 0.06, grit = 1, ...strip } = {}) => player(({ rate }) => {
  let [turns, f, to, amp, level, left, t, bend, tied] = [0, 50, 50, 0, 0, 0, 1, null, false];
  const move = keep(glide, rate), leak = keep(0.07, rate);
  let sigh = 0;
  const [fade, die] = [keep(0.014, rate), keep(ring, rate)];
  const high = new Svf(rate, 105, 0.8), low = new Svf(rate, 1900, 0.6), seen = { pitch: 0 };
  let [tick, long, how, push] = [0, 1, {}, drive];
  return {
    seen,
    note(e) {
      const target = hz(e.midi);
      // (A note that ends just now is not over yet: the next is slid into. Only after a hole is it struck.)
      if (!tied || left < -HOLE * rate) { f = target; level = e.vel; t = 0; sigh = SIGH; if (amp < 0.02) turns = 0; }
      to = target; left = long = e.n; tied = !!e.slide; how = e.how ?? {};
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
        if (!(t & 31)) { const x = 1 - left / long; low.set(1900 * 2 ** (2 * asks(how.open, x)), 0.6); push = drive * 2 ** (1.3 * asks(how.grit, x)); }
        const s = t++ / rate;
        // As the circuit has it: over an octave up for some 6 ms, not a slide; and its pitch
        // sinks with its strength, a sigh (Werner, Abel & Smith, DAFx 2014, on the TR-808).
        const up = s < 0.0055 ? 1.35 : 1.35 * Math.exp(-(s - 0.0055) / 0.0022);
        // The transistor stops leaking even when the note is held (bridged in drums-machine.js).
        turns += (f * (1 + up + sigh * amp * amp)) / rate;
        sigh *= leak;
        if (turns > 1) turns -= 1;
        level *= die;
        const want = left-- > 0 ? level : 0;
        amp = want + (amp - want) * (want > amp ? 0.98 : fade);
        const x = sine(turns);
        // Its floor stays a sine; beside it the same sine torn, without its bottom.
        const y = torn((x + 0.3 * x * x) * push * (0.4 + 0.6 * amp) * 1.8, 0.35);
        high.run(y); low.run(high.high);
        // (The pulse that strikes it lasts 1 ms, and some of it is heard.)
        if (s < 0.004) tick += ((s < 0.001 ? level : 0) - tick) * 0.35; else tick = 0;
        const z = (soft(x * 1.35) * 0.82 + low.low * grit) * amp + tick * 0.45;
        L[i] += z; R[i] += z;
      }
      seen.pitch = 69 + 12 * Math.log2(f / 440);
    },
  };
}, { octave: 1, level: -3, ...strip }, KNOBS.line);

/** Clipped, and more and more of it folded over instead. */
const torn = (x, fold) => { const s = soft(x); return fold ? s + (sine(x * 0.24 + 8) - s) * fold : s; };

/** Three saws that beat against each other under a slow filter. */
export const reese = ({ detune = 0.0075, open = 900, drive = 2.4, sub = 0.6, ...strip } = {}) => player(({ rate }) => {
  const filters = [0, 1].map(() => [new Svf(rate), new Svf(rate)]);
  const notch = [new Svf(rate), new Svf(rate)], floor = new Svf(rate, 150), centre = new Svf(rate, 150);
  let [f, to, left, amp, vel, t, s, tied, hot, long, how, loud] = [50, 50, 0, 0, 0, 0, 0, false, 0.7, 1, {}, 1];
  const ph = Float64Array.from([0, 0.33, 0.66, 0.2, 0.8]);
  const tune = [1, 1 + detune, 1 - detune, 1 + detune * 0.45, 1 - detune * 0.6], apart = Float64Array.from(tune);
  const slide = keep(0.035, rate);
  let until = 0, now = null;
  const seen = { pitch: 0 };
  return {
    seen,
    note(e) {
      to = hz(e.midi);
      now = e.whole ?? e;
      if (!tied || e.f > until + HOLE * rate) f = to;
      until = e.f + e.n;
      // (Its filters move by the song's clock, wherever the song was begun.)
      t = e.f;
      [left, long, vel, tied, hot, how] = [e.n, e.n, e.vel, !!e.slide, e.heat, e.how ?? {}]; seen.pitch = e.midi;
    },
    run(L, R, from, end) {
      if (left <= 0 && amp < 1e-4) return;
      for (let i = from; i < end; i++, t++) {
        if (!(t & 31)) {
          if (now.heats) hot = warmth(now, t);
          const at = 1 - left / long, wide = 2 ** (1.5 * leans(how.rock, at)), x = open * (0.35 + hot) * (1 + 0.55 * sine((t / rate) * 0.31)) * 2 ** (1.5 * leans(how.bright, at));
          loud = 2 ** (0.8 * leans(how.force, at));
          // (Further apart they beat faster.)
          for (let k = 0; k < 5; k++) apart[k] = wide === 1 ? tune[k] : 1 + (tune[k] - 1) * wide;
          filters.forEach(([a, b], k) => { a.set(x * (1 + 0.1 * k), 0.6); b.set(x * (1 + 0.1 * k), 1.3); });
          notch.forEach((n, k) => n.set(420 * 3 ** (0.5 + 0.5 * sine((t / rate) * 0.17 + 0.3 * k)), 0.9));
        }
        f = to + (f - to) * slide;
        const want = left-- > 0 ? vel : 0;
        amp += (want - amp) * (want > amp ? 0.01 : 0.004);
        let [l, r] = [0, 0];
        for (let k = 0; k < 5; k++) {
          const step = (f * apart[k]) / rate, x = saw((ph[k] = on(ph[k], step)), step);
          if (k !== 2 && k !== 4) l += x; if (k !== 1 && k !== 3) r += x;
        }
        s = on(s, f / rate);
        const [a, b] = filters;
        l = soft(a[1].run(a[0].run(l * 0.55)) * drive); r = soft(b[1].run(b[0].run(r * 0.55)) * drive);
        notch[0].run(l); notch[1].run(r); l -= notch[0].band * 0.75; r -= notch[1].band * 0.75;
        floor.run((l - r) * 0.5);
        // Keep the detuned oscillators from beating against the sub. Without a sub they carry the whole note.
        const sum = (l + r) * 0.3, side = floor.high * 0.75, under = sine(s) * sub;
        centre.run(sum);
        const mid = sum + Math.min(1, sub / 0.6) * (centre.high - sum);
        L[i] += (mid + side + under) * amp * loud; R[i] += (mid - side + under) * amp * loud;
      }
    },
  };
}, { octave: 1, level: -9, trim: -0.6 * Math.min(1, sub / 0.6), duck: 0.4, ...strip }, KNOBS.held);
