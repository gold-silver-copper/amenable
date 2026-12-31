// What the song keeps coming back to: its hook, what else is sung in it, and where it is quiet.

import { FPS, HOP, NOTHING } from "./frames.js";

/** Bars in a block: what is put into a remix whole. */
export const BLOCK = 4;
const power = (dB) => (dB <= NOTHING ? 0 : 10 ** (dB / 10)), clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/** `{ bars, blocks }`: of each bar its first beat, how loud it is (dB) and how much of it is sung; and all blocks of four bars that keep time, with how often each `comes` again and how much of a `hook` it is. */
export function formed({ beats, meter, ones }, { notes }, looks, stems) {
  const whole = ones.filter((b) => b + meter < beats.length && beats[b + meter] <= stems.length + 2400 && beats[b] >= -2400), rows = notes.map((r) => { const s = Math.sqrt(r.reduce((a, x) => a + x * x, 0)) || 1; return Float64Array.from(r, (x) => x / s); });
  const bars = whole.map((beat) => {
    const from = clamp(Math.round(beats[beat] / HOP), 0, looks.count - 1), to = clamp(Math.round(beats[beat + meter] / HOP), from + 1, looks.count);
    let [loud, sung, struck] = [0, 0, 0];
    for (let t = from; t < to; t++) { const v = power(looks.voice.level[t]), d = power(looks.drums.level[t]), b = power(looks.bed.level[t]), all = v + d + b; loud += all; struck += d; if (v > 3e-5 && v > 0.02 * all) sung++; }
    return { beat, loud: 10 * Math.log10(loud / (to - from) + 1e-9), sung: sung / (to - from), struck: loud > 0 ? struck / loud : 0, long: (to - from) / FPS };
  });
  const like = (a, b) => { let s = 0; for (let k = 0; k < meter; k++) { const x = rows[a.beat + k], y = rows[b.beat + k]; if (x && y) for (let i = 0; i < 12; i++) s += x[i] * y[i]; } return s / meter; };
  // (Long songs have some hundred bars: each is held against each once.)
  const n = bars.length, near = Array.from({ length: n }, () => new Float32Array(n));
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) near[i][j] = near[j][i] = like(bars[i], bars[j]);
  const long = Math.min(BLOCK, Math.max(1, n)), steady = (i) => { for (let k = 1; k < long; k++) if (!bars[i + k] || bars[i + k].beat !== bars[i].beat + k * meter) return false; return true; };
  const blocks = [];
  for (let i = 0; i + long <= n; i++) {
    if (!steady(i)) continue;
    const same = [];
    for (let j = 0; j + long <= n; j++) if (Math.abs(i - j) >= long) { let s = 0; for (let k = 0; k < long; k++) s += near[i + k][j + k]; same.push(s / long); }
    same.sort((a, b) => b - a);
    const own = bars.slice(i, i + long), of = (f) => own.reduce((s, b) => s + f(b), 0) / long;
    blocks.push({ bar: i, beat: bars[i].beat, bars: long, loud: of((b) => b.loud), sung: of((b) => b.sung), struck: of((b) => b.struck), comes: same.slice(0, 3).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(3, same.length)) });
  }
  const even = (f) => { const all = blocks.map(f), m = all.reduce((a, b) => a + b, 0) / (all.length || 1), s = Math.sqrt(all.reduce((a, b) => a + (b - m) ** 2, 0) / (all.length || 1)) || 1; return (b) => clamp((f(b) - m) / s, -2, 2); };
  const [comes, loud, sung] = [even((b) => b.comes), even((b) => b.loud), even((b) => b.sung)], first = bars[0]?.beat ?? 0;
  for (const b of blocks) {
    // A part begins where a new part of a song begins: on a bar whose number is a whole four from there where it grows louder.
    const before = bars[b.bar - 1], rises = before ? clamp((bars[b.bar].loud - before.loud) / 4, -1, 1) : 0, comesIn = before ? clamp(bars[b.bar].sung - before.sung, 0, 1) : 0;
    b.hook = comes(b) + 0.9 * loud(b) + 0.9 * sung(b) + 0.5 * rises + 0.3 * comesIn + ((b.beat - first) / meter % 4 === 0 ? 0.25 : 0);
  }
  return { bars, blocks, like: (a, b) => { let s = 0; for (let k = 0; k < long; k++) s += near[a.bar + k]?.[b.bar + k] ?? 0; return s / long; } };
}

/** What the loudest line of a stretch of beats sings, `[{ at, long, midi }]` in beats from its first: the voice if it sings, or else whoever plays single notes. */
export function tune(atoms, from, to, sung) {
  const own = atoms.filter((a) => a.beat >= from - 0.1 && a.beat < to - 0.1 && a.midi !== null && (sung ? a.part === "voice" : a.part === "bed" && a.midi > 52));
  const out = [];
  for (const a of own) {
    const at = Math.max(0, Math.round((a.beat - from) * 4) / 4), last = out.at(-1);
    if (last && at - last.at < 0.24) { if (a.loud > last.loud) Object.assign(last, { midi: Math.round(a.midi), loud: a.loud }); continue; }
    if (last) last.long = Math.min(last.long, at - last.at);
    out.push({ at, long: 2, midi: Math.round(a.midi), loud: a.loud });
  }
  if (out.length) out.at(-1).long = Math.min(2, to - from - out.at(-1).at);
  return out;
}
