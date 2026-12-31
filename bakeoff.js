// The contract: one performance that nobody touches, by an improviser who knows the song from the start.
import { RATE } from "./ears/file.js";
import { glance, whole } from "./ears/glance.js";
import { singer } from "./ears/singer.js";
import { study } from "./ears/study.js";
import { Concert } from "./show/concert.js";

export const name = "live";
/** The most of a song that is listened to: its first eight minutes. */
const LONGEST = 480 * RATE;

/** That performance, whole: whoever measures wants its score too. */
export function performed(song, { parts = null, seed = 1 } = {}) {
  const short = ({ l, r }) => (l.length > LONGEST ? { l: l.subarray(0, LONGEST), r: r.subarray(0, LONGEST) } : { l, r }), heard = short(song), known = whole(glance(heard));
  Object.assign(known, whole(study(heard, known)));
  const own = parts && { voice: short(parts.voice), drums: short(parts.drums), grain: parts.grain ?? 1 };
  if (own) Object.assign(known, whole(singer(known, own)));
  const concert = new Concert(heard, known, { seed });
  if (own) concert.gets(own);
  while (!concert.over) concert.block();
  return concert;
}

export async function remix(song, how) {
  const concert = performed(song, how), { l, r } = concert.read(0, concert.frames), { s, known } = { s: concert.mind.s, known: concert.mind.known }, time = (f) => `${Math.floor(f / RATE / 60)}:${String(Math.floor((f / RATE) % 60)).padStart(2, "0")}`;
  const notes = [
    `The song: ${known.bpm.toFixed(1)} BPM in ${known.meter}${known.machine ? "" : ", by hand"}, ${known.bars} bars, ${"C C# D D# E F F# G G# A A# B".split(" ")[known.key.tonic]} ${known.key.mode}, its hook at bar ${known.hook + 1}; ${known.stage < 3 ? "nobody has told the voice from the band" : known.sings ? "somebody sings" : "nobody sings"}.`,
    `Played at ${s.tempo.toFixed(1)} BPM, ${s.semis >= 0 ? "up" : "down"} ${Math.abs(s.semis).toFixed(1)} semitones; the course is "${s.course}".`,
    ...concert.bars.filter((b, i, all) => b.scene && b.scene !== all[i - 1]?.scene).map((b) => `${time(b.f)} ${b.scene} (${Math.round(100 * b.heat)}%): ${b.says}`),
  ].join("\n");
  return { l, r, notes };
}
