// A remix without a listener: the seed-th of a run in which the critic alone chooses, each from another corner of what was found.
import { listen } from "./song/listen.js";
import { Bench, unassisted } from "./breed/search.js";
import { express } from "./breed/score.js";
import { say } from "./breed/language.js";
import { render } from "./play/render.js";
import { fitted } from "./song/fit.js";

export const name = "breed";
/** What was heard of a song is the same for all its remixes. */
const known = new WeakMap();

/** All there is to say of one: its sound, its notes, and how it was found. */
export function made(song, { parts = null, seed = 1 } = {}) {
  const kept = known.get(song), of = kept && kept.parts === parts ? kept : { parts, bench: (() => { const x = fitted(song, parts); return new Bench(x.song, x.parts, listen(x.song, x.parts)); })() };
  known.set(song, of);
  const { bench } = of, { heard } = bench, work = unassisted(bench, seed);
  let found; for (;;) { const { done, value } = work.next(); if (done) { found = value; break; } }
  const { best, archive, heard: tried } = found, score = express(best.tree, heard), { l, r } = render(score, heard, bench.cloth(score));
  const bad = tried.filter((x) => x.judged.said).map((x) => x.judged.said), minutes = `${Math.floor(score.seconds / 60)}:${String(Math.round(score.seconds % 60)).padStart(2, "0")}`;
  const notes = [
    `${heard.bpm.toFixed(1)} BPM in ${heard.meter}, ${heard.key.name}, ${heard.bars} bars, ${heard.phrases.length} phrases, hook at bar ${heard.phrases[heard.hooks[0]].bar}; ${heard.sings ? "somebody sings" : heard.told ? "nobody sings" : "no net told who sings"}.`,
    `${archive.tried} scores read, ${archive.cells.size} kinds kept, ${tried.length} rendered and listened to${bad.length ? ` (one ${[...new Set(bad)].join(", one ")})` : ""}. This one was heard in ${best.drops.length} of its drops: ${best.drops.map((j) => j.said || "well").join(", ")}.`,
    `${score.pace.tempo.toFixed(1)} BPM, the song ${score.pace.speed.toFixed(2)} as fast and ${score.semis} semitones up; ${minutes}: ${score.scenes.map((s) => `${s.kind === "drop" ? s.unit[0] : s.kind}${s.bars}`).join(" ")}.`,
    say(best.tree),
  ].join("\n");
  return { l, r, notes, best, archive, tried, score, bench };
}
export async function remix(song, how) { const { l, r, notes } = made(song, how); return { l, r, notes }; }
