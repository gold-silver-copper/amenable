// The arrangement played: a second at a time, each as it will be heard, so that whoever listens can begin before the end is there.
import { perform } from "../music/song.js";
import { Renderer } from "../engine/render.js";
import { OWN, SEATS } from "./cast.js";

export const RATE = 48000;
/** What is under this is silence, and the last of it that is kept (s). */
const SILENT = 0.0008, AFTER = 0.4;

/** What a page shows of a score: for each seat its notes, `[from, to, midi]` in seconds, and for the recording its cuts, `[from, to, beat of the take]`; and the scenes. */
export function shown(score, arranged, mute = []) {
  const lanes = score.players.map((seat, p) => ({ seat, says: OWN[seat] ?? SEATS[seat]?.says ?? "sweeps", who: arranged.seats[seat] ?? "", own: seat in OWN, notes: [], p }));
  for (const e of score.events) {
    const lane = lanes[e.p], a = e.f / RATE, b = (e.f + e.n) / RATE;
    lane.notes.push(e.tape ? [a, b, e.tape.take ? 0.5 : (e.from % 1) * 2, e.rev ? 1 : 0] : e.hit ? [a, a + 0.06, HEIGHT[e.hit] ?? 0.5] : [a, b, e.midi]);
  }
  const all = lanes.filter((l) => l.seat !== "fx" && (l.notes.length || mute.includes(l.seat)));
  return { lanes: all.map(({ p, ...l }) => l), scenes: score.sections.map((s, i) => ({ name: arranged.sections[i].name, kind: arranged.sections[i].kind, from: s.f / RATE, to: (s.f + s.n) / RATE })), seconds: score.frames / RATE, bpm: score.bpm };
}
/** How high a stroke stands in its lane. */
const HEIGHT = { kick: 0.05, bass: 0.05, floor: 0.2, tom: 0.35, snare: 0.5, ghost: 0.5, clap: 0.6, hat: 0.8, open: 0.85, ride: 0.9, crash: 1, cymbal: 1 };

/**
 * Plays it. `chunk(l, r, from)` is given each second as it is made and may be waited for; `begun(shown)` is told the score before the first. Gives `{ l, r }`. `stopped()` says whether anybody still wants it.
 */
export async function play(arranged, { chunk = null, begun = null, tell = () => {}, stopped = () => false, mute = [] } = {}) {
  tell(0, "handing out the parts");
  const score = perform(arranged.made), renderer = new Renderer(score, arranged.made), L = new Float32Array(score.frames), R = new Float32Array(score.frames);
  await begun?.(shown(score, arranged, mute));
  let last = 0;
  for (let from = 0; from < score.frames; from += RATE) {
    const to = Math.min(score.frames, from + RATE), l = L.subarray(from, to), r = R.subarray(from, to);
    renderer.fill(l, r);
    for (let i = 0; i < l.length; i++) if (Math.abs(l[i]) > SILENT || Math.abs(r[i]) > SILENT) last = from + i;
    tell(to / score.frames, "playing");
    if (chunk) await chunk(l, r, from);
    if (stopped()) return null;
  }
  // (What rings on after the last note is kept as long as there is any of it, and let go.)
  const n = Math.min(score.frames, last + Math.round(AFTER * RATE)), out = { l: L.slice(0, n), r: R.slice(0, n), score }, fade = Math.min(n, Math.round(AFTER * RATE));
  for (let i = 0; i < fade; i++) { const g = i / fade; out.l[n - 1 - i] *= g; out.r[n - 1 - i] *= g; }
  return out;
}
