// What an ear would notice of a remix, as numbers: how loud it is and where, whether it is on its own beat, whether there are holes or clicks in it.
import { filters, pass } from "../players/dsp.js";
import { looks } from "../ear/looks.js";
import { HOP, standing, strokes } from "../ear/beat.js";

const RATE = 48000;
/** How loud each half second is (ITU-R BS.1770, no gate): LUFS. */
export function loudness(l, r, each = RATE / 2) {
  const y = [l, r].map((x) => { const z = Float64Array.from(x); pass(filters(RATE, ["shelf", 1682, 0.707, 4], ["high", 38.1, 0.5]), z, z.length); return z; }), out = [];
  for (let i = 0; i + each <= l.length; i += each) { let s = 0; for (const z of y) for (let k = i; k < i + each; k++) s += z[k] * z[k]; out.push(-0.691 + 10 * Math.log10(s / each + 1e-12)); }
  return out;
}
const at = (all, p) => { const s = [...all].sort((a, b) => a - b); return s[Math.floor(p * (s.length - 1))]; };
const BANDS = [[25, 60], [60, 120], [120, 250], [250, 500], [500, 1000], [1000, 2000], [2000, 4000], [4000, 8000], [8000, 16000]];

/** Where a step stands far out of what moves about it: a click. */
export function clicks(x) { const out = []; for (let i = 100; i < x.length - 100; i++) { const d = Math.abs(x[i] - x[i - 1]); if (d < 0.12) continue; let s = 0; for (let k = 2; k < 50; k++) s = Math.max(s, Math.abs(x[i - k] - x[i - k - 1]), Math.abs(x[i + k] - x[i + k - 1])); if (d > 6 * s) out.push(i); } return out; }
/** `bpm`: the beat it should be on. */
export function measured(l, r, bpm) {
  const each = loudness(l, r), sounding = each.filter((x) => x > -50), n = l.length;
  let [peak, bad, jumps, hole, longest] = [0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) { const a = Math.max(Math.abs(l[i]), Math.abs(r[i])); if (!(a <= 4)) bad++; if (a > peak) peak = a; if (a < 0.002) { hole++; if (i < n - RATE && hole > longest) longest = hole; } else hole = 0; }
  for (const x of [l, r]) jumps += clicks(x).length;
  // How much more is struck on its sixteenths than anywhere: by the whole of it, for a tempo that never strays.
  const mono = l.map((x, i) => 0.5 * (x + r[i])), row = standing(strokes(mono).all), step = ((60 / bpm) * RATE) / HOP / 2;
  let [on, all] = [0, 0];
  for (let i = 0; i < row.length; i++) { const off = Math.abs(i / step - Math.round(i / step)) * step; all += row[i]; if (off < 2) on += row[i]; }
  const sums = BANDS.map(() => 0), N = 4096;
  looks(mono, N, N, (t, p) => BANDS.forEach(([a, b], k) => { for (let i = Math.ceil((a * N) / RATE); i < (b * N) / RATE; i++) sums[k] += p[i]; }));
  const whole = sums.reduce((a, b) => a + b);
  return { seconds: n / RATE, loud: at(sounding, 0.9), middle: at(sounding, 0.5), quiet: at(sounding, 0.1), peak, bad, jumps, hole: longest / RATE, beat: on / all / Math.min(1, 4 / step), bands: sums.map((x) => 10 * Math.log10(x / whole + 1e-9)) };
}
export const row = (name, m) => `MIX ${name.padEnd(30)} ${m.seconds.toFixed(0).padStart(4)} s  loud ${m.loud.toFixed(1)} middle ${m.middle.toFixed(1)} quiet ${m.quiet.toFixed(1)} LUFS  peak ${m.peak.toFixed(2)}  clicks ${m.jumps}  hole ${m.hole.toFixed(2)} s  on the beat x${m.beat.toFixed(2)}  bands ${m.bands.map((x) => x.toFixed(0)).join(" ")}${m.bad ? `  BAD ${m.bad}` : ""}`;
