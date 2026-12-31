// The door for a judge without a browser. It is the code the page uses: it listens, writes a program, and plays that program.

import { author, onReel, prepared, rendered } from "./remix.js";

export const name = "ghost";

/** `song` is `{ l, r }` at 48 kHz, `parts` nothing or `{ voice: { l, r }, drums: { l, r } }`, `seed` 1, 2, 3 …; gives `{ l, r, notes, program }` (the commits, each with its whole text). */
export async function remix(song, { parts = null, seed = 1 } = {}) {
  const { tape, heard } = prepared(song, parts), what = author(heard, seed), { l, r, score } = rendered(what, seed, onReel(tape, heard)), { facts } = what, near = (x) => Math.round(x * 10) / 10;
  const notes = [
    `"${what.title}": ${what.commits.length} commits, ${facts.bars} bars of ${heard.meter} at ${facts.bpm} BPM (the song goes at ${near(heard.bpm)}${facts.each === 1 ? "" : `, ${facts.each} of our beats to one of its`}), pitched ${facts.up}, form "${facts.form}"`,
    `heard: ${heard.bars} bars, key ${heard.key.tonic} ${heard.key.mode}, hook at ${facts.places.hook} (${heard.places.hook.times} times), quiet at ${facts.places.quiet}, ${facts.sings ? "somebody sings" : "nobody sings"}; drums on ${facts.kits.join(" and ")}, bass ${facts.bass}`,
    what.commits.map((c) => `${(score.at[c.bar] / 48000).toFixed(0)}s ${c.drop ? "+ " : ""}${c.why}`).join(" | "),
  ].join("\n");
  return { l, r, notes, program: what.commits };
}
