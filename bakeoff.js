// The champion, by the contract of the bakeoff: the app as it is on `main`.
import { cleaned, listen } from "./remix/listen.js";
import { GRAIN } from "./remix/parts.js";
import { render } from "./remix/render.js";
import { told } from "./remix/stems.js";
import { write } from "./remix/write.js";
const whole = (work) => { for (;;) { const step = work.next(); if (step.done) return step.value; } };
export const name = "champion";
export async function remix({ l, r }, { parts, seed }) {
  const clean = whole(cleaned({ l: l.slice(), r: r.slice() })), kept = new Map(), n = clean.l.length;
  // (What it is given is as loud as the song was; it makes the song as loud as it likes.)
  let [xy, xx] = [0, 0];
  for (let i = 0; i < n; i += 7) { xy += clean.l[i] * l[i]; xx += l[i] * l[i]; }
  const gain = xx ? xy / xx : 1, own = (x) => Int16Array.from({ length: n }, (_, i) => Math.max(-32767, Math.min(32767, ((x[i] ?? 0) * gain) / GRAIN)));
  const heard = whole(listen(clean)); whole(told(clean, heard, kept, parts && { vl: own(parts.voice.l), vr: own(parts.voice.r), dl: own(parts.drums.l), dr: own(parts.drums.r), grain: GRAIN }));
  const score = write(heard, seed), out = whole(render(score, heard, clean, { kept }));
  return { l: out.l, r: out.r, notes: `${score.called}, ${score.tempo} BPM` };
}
