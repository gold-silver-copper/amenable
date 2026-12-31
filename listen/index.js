// Everything that is known of a song, in the order in which it is found out.

import { cut } from "./atoms.js";
import { counted } from "./beat.js";
import { formed } from "./form.js";
import { chorded, looked } from "./frames.js";
import { keyed } from "./key.js";
import { Stems, guessed } from "./stems.js";

/** Runs a generator as the part `from` to `to` of another. */
export function* within(work, from, to) {
  for (;;) { const { done, value } = work.next(); if (done) return value; yield from + (to - from) * (value || 0); }
}

/** `song` is `{ l, r }` at 48 kHz, `parts` its voice and drums, `{ voice: { l, r, grain }, drums }`, or null. A generator that yields how far it is, and returns what `write` and `render` need. */
export function* listen(song, parts = null) {
  const stems = new Stems(song, parts);
  if (!parts) stems.told(yield* within(guessed(song), 0, 0.35));
  const looks = yield* within(looked(stems), 0.35, 0.7), chords = yield* within(chorded(stems), 0.7, 0.8), time = yield* within(counted(stems, looks, chords), 0.8, 0.85);
  const keys = keyed(chords, time.beats), atoms = yield* within(cut(stems, looks, time.beats, keys), 0.85, 0.99), form = formed(time, keys, looks, stems);
  yield 1;
  // Whether anybody sings at all, or the voice is only what the net or the guess was left with.
  const sung = form.bars.filter((b) => b.sung > 0.35).length > Math.max(1, 0.12 * form.bars.length) && atoms.filter((a) => a.part === "voice" && a.midi !== null).length > 12;
  return { stems, looks, ...time, keys, atoms, ...form, sung };
}
