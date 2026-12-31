// Which notes the song is made of: how far it is tuned off, its key, and the chord under each beat.

import { RATE } from "../net/file.js";
import { FINE, SLOW } from "./frames.js";

/** The notes of a key, as semitones over its first. */
export const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
/** How well each note sits in a key (Krumhansl and Kessler 1982). */
const SITS = { major: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], minor: [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17] };
const alike = (a, b) => { const n = a.length, [p, q] = [a, b].map((x) => x.reduce((s, y) => s + y, 0) / n); let [xy, xx, yy] = [0, 0, 0]; for (let i = 0; i < n; i++) { xy += (a[i] - p) * (b[i] - q); xx += (a[i] - p) ** 2; yy += (b[i] - q) ** 2; } return xx && yy ? xy / Math.sqrt(xx * yy) : 0; };

/**
 * `{ tuning, tonic, mode, name, chords, notes }`: semitones it is tuned over 440, its key, for each beat its chord `{ root, minor, tones }` and
 * its twelve notes. All notes are in the song's own tuning: 69 is its A.
 */
export function keyed({ count, notes, lows }, beats) {
  // Peaks lie about the middle of their semitone, once one knows where that is.
  let [x, y] = [0, 0];
  const all = new Float64Array(FINE);
  for (let i = 0; i < count * FINE; i++) all[i % FINE] += notes[i];
  all.forEach((v, k) => { x += v * Math.cos((2 * Math.PI * k) / 5); y += v * Math.sin((2 * Math.PI * k) / 5); });
  const tuning = Math.atan2(y, x) / (2 * Math.PI), many = beats.length;
  const share = Array.from({ length: FINE }, (_, k) => (((Math.round(k / 5 - tuning)) % 12) + 12) % 12), rows = Array.from({ length: many }, () => new Float64Array(12)), floors = rows.map(() => new Float64Array(12));
  for (let b = 0; b < many; b++) {
    const from = Math.max(0, Math.round((beats[b] * SLOW) / RATE)), to = Math.min(count, Math.max(from + 1, Math.round(((beats[b + 1] ?? beats[b] + RATE / 2) * SLOW) / RATE)));
    for (let t = from; t < to; t++) for (let k = 0; k < FINE; k++) { rows[b][share[k]] += notes[t * FINE + k] / (to - from); floors[b][share[k]] += lows[t * FINE + k] / (to - from); }
  }
  const sum = new Float64Array(12);
  rows.forEach((r, b) => r.forEach((v, k) => { sum[k] += v + 0.5 * floors[b][k]; }));
  let key = { tonic: 9, mode: "minor", fits: -Infinity };
  for (const mode of ["major", "minor"]) for (let tonic = 0; tonic < 12; tonic++) { const fits = alike(sum, SITS[mode].map((_, k) => SITS[mode][(k - tonic + 12) % 12])); if (fits > key.fits) key = { tonic, mode, fits }; }
  const scale = new Set(SCALES[key.mode].map((s) => (s + key.tonic) % 12));

  // The chord of a beat is the one its notes are likest, and it stays unless the next is plainly another.
  const chords = Array.from({ length: 24 }, (_, c) => { const root = c % 12, minor = c >= 12, tones = [root, (root + (minor ? 3 : 4)) % 12, (root + 7) % 12]; return { root, minor, tones, own: tones.every((t) => scale.has(t)) }; });
  const fits = rows.map((r, b) => {
    const size = Math.sqrt(r.reduce((s, v) => s + v * v, 0)) || 1, deep = floors[b].reduce((s, v) => s + v, 0) || 1;
    return chords.map(({ root, tones, own }) => (r[tones[0]] + 0.9 * r[tones[1]] + r[tones[2]]) / size / 1.7 + (0.5 * floors[b][root]) / deep + (own ? 0.12 : 0));
  });
  let best = fits[0] ?? new Array(24).fill(0);
  const back = [];
  for (let b = 1; b < many; b++) {
    const top = best.indexOf(Math.max(...best)), from = new Int8Array(24);
    best = best.map((v, c) => { const moves = best[top] - 0.45; from[c] = moves > v ? top : c; return Math.max(v, moves) + fits[b][c]; });
    back.push(from);
  }
  let c = best.indexOf(Math.max(...best));
  const way = [c];
  for (let b = back.length - 1; b >= 0; b--) way.unshift(c = back[b][c]);
  return { tuning, tonic: key.tonic, mode: key.mode, fits: key.fits, name: `${NAMES[key.tonic]} ${key.mode}`, chords: way.map((k) => chords[k]), notes: rows };
}

/** The nearest note to `midi` that is in the key, or in a chord of three. */
export function inKey(midi, { tonic, mode }, chord = null) {
  const own = chord ? chord.tones : SCALES[mode].map((s) => (s + tonic) % 12), whole = Math.round(midi);
  for (let d = 0; d < 7; d++) for (const x of midi >= whole ? [whole + d, whole - d] : [whole - d, whole + d]) if (own.includes(((x % 12) + 12) % 12)) return x;
  return whole;
}
/** So many steps of the key up from a note that is in it. */
export function climbed(midi, steps, key) {
  const own = SCALES[key.mode].map((s) => (s + key.tonic) % 12), way = Math.sign(steps);
  let x = inKey(midi, key);
  for (let k = Math.abs(steps); k > 0;) { x += way; if (own.includes(((x % 12) + 12) % 12)) k--; }
  return x;
}
