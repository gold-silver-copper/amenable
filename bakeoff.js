// What the judge runs, and the same that the page runs: a song in, a remix out.
import { arrange } from "./band/arrange.js";
import { play } from "./band/play.js";
import { hear } from "./ear/hear.js";

export const name = "By ear";
/** The last song heard: whoever asks for another remix of it has not to wait for it to be learnt again. */
let last = null;

/** `song`: `{ l, r }` at 48 kHz. `parts`: its `{ voice, drums }`, or null. `seed`: 1, 2, 3... Gives `{ l, r, notes }`. */
export async function remix(song, { parts = null, seed = 1 } = {}) {
  if (last?.l !== song.l || last?.voice !== parts?.voice?.l) last = { l: song.l, voice: parts?.voice?.l, heard: hear(song, parts) };
  const arranged = arrange(last.heard, seed), { l, r } = await play(arranged);
  return { l, r, notes: arranged.notes.join("\n") };
}
