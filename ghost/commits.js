// What is done to a program: `{ bars, why, text }` one after another, each with the whole text as it stands from then on.

import { mark } from "../music/random.js";

/** The widest a row may be. */
export const WIDE = 54;

/** Commits with the bar each begins on, and a name of seven letters. `drop`: thrown in at once, and all begins anew there; `anew`: that without the throwing. */
export function counted(commits) {
  let bar = 0;
  return commits.map((c) => { const at = bar; bar += c.bars; return { ...c, bar: at, hash: mark(`${c.text}/${at}`).slice(-7).padStart(7, "0") }; });
}
