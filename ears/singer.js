// The third look, once the net has told the voice from the band (parts.js), minutes later perhaps: when he sings and when he takes breath, where each of
// his syllables begins and on what note. So the improviser can leave him alone, or play him.

import { clamp } from "../players/dsp.js";
import { RATE } from "./file.js";
import { LEVEL, mean } from "./glance.js";
import { formed, thinned } from "./study.js";

/** Samples in one of its steps: a hundredth of a second. */
const STEP = 480;
/** Whom one hears as singing: so far under the loudest of the voice, and of the song; and for how long he may be silent before it is a breath. */
const SOFT = 0.12, BREATH = 0.28;

/** The note a sound at 12 kHz is on, near a sample, or null if it is on none: by how it comes again after one swing (de Cheveigné and Kawahara 2002). */
function noteAt(x, at) {
  const wide = 420, rate = RATE / 4, most = 170;
  if (at < 0 || at + wide + most >= x.length) return null;
  let sum = 0;
  const d = new Float64Array(most + 1);
  for (let lag = 1; lag <= most; lag++) { let s = 0; for (let i = at; i < at + wide; i++) s += (x[i] - x[i + lag]) ** 2; sum += s; d[lag] = sum ? (s * lag) / sum : 1; }
  for (let lag = 11; lag < most; lag++) if (d[lag] < 0.18) {
    while (lag + 1 < most && d[lag + 1] < d[lag]) lag++;
    const [a, b, c] = [d[lag - 1], d[lag], d[lag + 1]];
    return 69 + 12 * Math.log2(rate / (lag + clamp((0.5 * (a - c)) / (a - 2 * b + c || 1), -0.5, 0.5)) / 440);
  }
  return null;
}

/**
 * Listens to the voice alone. `parts` is `{ voice: { l, r }, drums: { l, r }, grain }`, a sample being so many times `grain`.
 * It gives `sings` (whether anybody does), `sung` for each beat (0 to 1), `lines` as `[from, to]` in beats from breath to breath, `syllables` as
 * `{ at, beat, long, midi, loud }`, and the form anew, for a hook is what is sung.
 */
export function* singer(known, { voice, drums, grain = 1 }) {
  const { frames } = known, many = Math.ceil(frames / STEP), loud = new Float32Array(many), mono = new Float32Array(frames), g = 0.5 * grain * known.gain;
  for (let k = 0; k < many; k++) {
    let e = 0;
    for (let i = k * STEP, end = Math.min(frames, i + STEP); i < end; i++) { const x = (voice.l[i] + voice.r[i]) * g; mono[i] = x; e += x * x; }
    loud[k] = Math.sqrt(e / STEP);
    if (k % 4000 === 0) yield (0.4 * k) / many;
  }
  const sorted = Float32Array.from(loud).sort(), top = sorted[Math.floor(0.95 * (many - 1))], least = Math.max(SOFT * top, 0.02 * LEVEL * 4), on = Uint8Array.from(loud, (x) => (x > least ? 1 : 0));
  // A breath is a silence of some length; a shorter one is a consonant. And what sounds for less than that is not singing.
  const runs = [], gap = Math.round((BREATH * RATE) / STEP);
  for (let k = 0; k < many; k++) if (on[k]) { const last = runs.at(-1); if (last && k - last[1] <= gap) last[1] = k + 1; else runs.push([k, k + 1]); }
  const lines = runs.filter(([a, z]) => z - a > 22), held = lines.reduce((s, [a, z]) => s + z - a, 0) / many, sings = held > 0.05 && top > 0.1 * LEVEL;
  const small = yield* thinned(mono), { beats, first, count } = known;
  let b = 0;
  const beatOf = (sample) => { while (b > 0 && beats[b] > sample) b--; while (b < count - 1 && beats[b + 1] <= sample) b++; return b - first + (sample - beats[b]) / (beats[b + 1] - beats[b]); };
  const sung = new Float32Array(count);
  for (let i = 0; i < count; i++) { const a = clamp(Math.round(beats[i] / STEP), 0, many - 1), z = clamp(Math.round(beats[i + 1] / STEP), a + 1, many); let s = 0; for (let k = a; k < z; k++) s += on[k] ? Math.min(1, loud[k] / (0.6 * top || 1)) : 0; sung[i] = sings ? s / (z - a) : 0; }
  // A syllable begins where he is suddenly louder than he was a moment ago, or comes out of a silence.
  const syllables = [];
  if (sings) for (const [a, z] of lines) {
    const starts = [];
    for (let k = a; k < z; k++) {
      const now = Math.max(loud[k], loud[k + 1] ?? 0, loud[k + 2] ?? 0), was = Math.min(loud[k - 1] ?? 0, loud[k - 2] ?? 0, loud[k - 3] ?? 0), rise = now / (was + 0.15 * least);
      if ((k === a || (rise > 1.7 && now > 1.5 * least)) && (!starts.length || k - starts.at(-1) >= 9)) starts.push(k);
    }
    starts.forEach((k, i) => {
      const end = starts[i + 1] ?? z, at = k * STEP, notes = [6, 9, 12, 15].filter((d) => k + d < end).map((d) => noteAt(small, Math.round(((k + d) * STEP) / 4))).filter((x) => x !== null).sort((x, y) => x - y);
      syllables.push({ at, beat: beatOf(at), long: (end - k) * STEP, midi: notes.length ? notes[notes.length >> 1] : null, loud: Math.max(...loud.subarray(k, Math.min(end, k + 25))) });
    });
  }
  yield 0.8;
  // How loud the band's own drummer is against all: a song may have none.
  let own = 0;
  for (let i = 0; i < frames; i += 11) { own += ((drums.l[i] + drums.r[i]) * g) ** 2; }
  const ownLoud = Math.sqrt(own / Math.ceil(frames / 11));
  const seen = Object.assign(Object.create(Object.getPrototypeOf(known)), known, { sung: sings ? sung : undefined });
  return { stage: 3, sings, sung: sings ? sung : undefined, voiceLoud: sings ? mean(lines.flatMap(([a, z]) => Array.from(loud.subarray(a, z)))) : 0, drummer: ownLoud, lines: sings ? lines.map(([a, z]) => [beatOf(a * STEP), beatOf(z * STEP)]) : [], syllables, ...formed(seen) };
}
