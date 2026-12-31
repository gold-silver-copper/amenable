// What might have been heard on a song, for laws that need no sound: songs of every shape a listener could tell of, by number.
import { random } from "../music/random.js";
import { STEPS } from "../hear/ear.js";

export function heardOf(n, more = {}) {
  const rand = random(`heard/${n}`), meter = n % 5 === 3 ? 3 : 4, bpm = [128, 92, 174, 141, 79, 110, 156, 199, 102, 120][n % 10] + rand(), bars = [96, 60, 120, 48, 24, 200, 80, 12, 5, 70][(n * 3) % 10], first = n % meter;
  const step = (60 * 48000) / bpm, many = first + bars * meter + 2, beats = Array.from({ length: many }, (_, i) => 5000 + i * step + 40 * Math.sin(i / 9)), sings = n % 3 !== 2;
  const words = Array.from({ length: 2 * many }, () => (sings && rand.chance(0.4) ? rand() : 0)), hits = Array.from({ length: 2 * many }, (_, h) => (h % 2 ? 0.3 : 0.8) * rand());
  const each = Array.from({ length: bars }, (_, b) => ({ from: beats[first + b * meter] / 48000, loud: b < 4 ? -14 : -3 + rand(), sung: sings && b % 8 > 1 ? 0.7 : 0, words: 0.2, busy: rand(), low: 0, chord: rand.int(1, 7), sure: 1 }));
  const wide = bars >= 24 ? 8 : bars >= 8 ? 4 : bars, place = (b, w = wide) => ({ bar: Math.max(1, Math.min(bars - w + 1, b)), bars: w }), hook = place(1 + 4 * Math.floor(bars / 9));
  const places = { hook: { ...hook, times: 3, again: [] }, verse: place(9), other: place(Math.floor(bars * 0.7)), solo: place(Math.floor(bars * 0.5)), loud: place(3), quiet: place(bars - 3, 4), start: { bar: 1, bars: Math.min(8, bars) }, end: place(bars - 3, 4) };
  return { seconds: beats.at(-1) / 48000 + 1, bpm, beats, first, meter, bars, sure: 3, key: { tonic: (n * 7) % 12, mode: Object.keys(STEPS)[n % 4], sure: 0.8, clear: 0.1 }, tuning: 0.1, gains: {}, somebody: sings ? 1 : 0, beaters: 1, hits, sung: words.map((x) => Math.min(1, x * 2)), words, each, places, ...more };
}
