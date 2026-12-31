// From a song to a remix of it, the whole way, for whoever has no page: what the page does in its workers is these same calls.

import { listened } from "./hear/ear.js";
import { guessed } from "./hear/split.js";
import { taped } from "./hear/tape.js";
import { author } from "./write/author.js";
import { played, staged } from "./ghost/song.js";
import { Renderer } from "./engine/render.js";

export const RATE = 48000;
/** The most seconds of a song that are used, and the fewest that can be cut up: what is shorter goes round. */
const LONGEST = 480, SHORTEST = 12;

/** A song on tape, and what was heard on it. `parts` is `{ voice, drums }` if somebody has told them apart; or they are guessed at. */
export function prepared({ l, r = l }, parts = null, tell = () => {}) {
  const most = LONGEST * RATE, fits = (x) => {
    if (x.length > most) return x.subarray(0, most);
    if (x.length >= SHORTEST * RATE || !x.length) return x.length ? x : new x.constructor(SHORTEST * RATE);
    const n = Math.ceil((SHORTEST * RATE) / x.length), out = new x.constructor(x.length * n); for (let i = 0; i < n; i++) out.set(x, i * x.length); return out;
  };
  const song = { l: fits(l), r: fits(r) }, told = parts && { ...parts, voice: { l: fits(parts.voice.l), r: fits(parts.voice.r) }, drums: { l: fits(parts.drums.l), r: fits(parts.drums.r) } };
  const own = told ?? guessed(song, (x) => tell(0.45 * x)), tape = taped(song, own), heard = listened(tape, (x) => tell(told ? x : 0.45 + 0.55 * x));
  return { tape, heard };
}
/** The tape as it goes on the machine: with the song's own beats laid over it. */
export const onReel = (tape, heard) => ({ ...tape, beats: Float64Array.from(heard.beats), first: heard.first, tuning: heard.tuning, gains: heard.gains, hits: heard.hits });
/** A program with its commits, as sound. */
export function* sounding(score, reel, chunk = RATE) {
  const player = new Renderer(...staged(score, reel));
  while (!player.over) { const n = Math.min(chunk, score.frames - player.position), l = new Float32Array(n), r = new Float32Array(n); player.fill(l, r); yield { l, r, at: player.position, of: score.frames }; }
}
export function rendered(what, seed, reel) {
  const { score } = played(what, `remix/${seed}`), l = new Float32Array(score.frames), r = new Float32Array(score.frames);
  let at = 0;
  for (const piece of sounding(score, reel)) { l.set(piece.l, at); r.set(piece.r, at); at += piece.l.length; }
  return { l, r, score };
}
export { author };
