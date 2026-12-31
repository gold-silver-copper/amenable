// The whole of it without a page: a song in, a remix out. The page's worker (page/worker.js) runs the same three steps.

import { listen, within } from "./listen/index.js";
import { write } from "./make/write.js";
import { render } from "./play/render.js";
import { LONGEST, RATE } from "./net/file.js";

export const name = "splice";

/** The first eight minutes of a song, which are all that is used. */
export function shortened(song, parts) {
  const most = LONGEST * RATE, cut = (x) => ({ ...x, l: x.l.subarray(0, most), r: x.r.subarray(0, most) });
  return [cut(song), parts && { ...parts, voice: cut(parts.voice), drums: cut(parts.drums) }];
}

/** A take of what was heard, as a generator: it yields how far it is and returns `{ l, r, notes, score, levels }`. */
export function* take(heard, seed, wishes) {
  const score = write(heard, seed, wishes);
  yield 0.05;
  const { l, r, levels } = yield* within(render(score, heard), 0.05, 1);
  return { l, r, notes: score.said.join("\n"), score, levels };
}

/** `song` is `{ l, r }` at 48 kHz, `parts` its voice and drums or null; `seed` 1, 2, 3...; `ban` and `favour`, numbers of atoms, may be given. */
export async function remix(song, { parts = null, seed = 1, ban, favour } = {}) {
  const whole = (work) => { for (;;) { const { done, value } = work.next(); if (done) return value; } };
  const { l, r, notes } = whole(take(whole(listen(...shortened(song, parts))), seed, { ban, favour }));
  return { l, r, notes };
}
