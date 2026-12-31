// The arrangement played: a second at a time, each as it will be heard, so that whoever listens can begin before the end is there.
import { perform } from "../music/song.js";
import { Renderer } from "../engine/render.js";
import { OWN, SEATS } from "./cast.js";

export const RATE = 48000;
/** What is under this is silence, and the last of it that is kept (s). */
const SILENT = 0.0008, AFTER = 0.4;
/** Samples over which two passes meet. */
const SEAM = 2400;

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
 * Plays it, from `start` (a second) on, and then what is before that: whoever changes a player in the middle of a song need not wait for its beginning. `chunk(l, r, from)` is given each second as it is
 * made and may be waited for; `begun(shown)` is told the score before the first. Gives `{ l, r }`, or nothing if `stopped()` says that nobody wants it any more.
 */
export async function play(arranged, { start = 0, chunk = null, begun = null, tell = () => {}, stopped = () => false, mute = [] } = {}) {
  tell(0, "handing out the parts");
  const score = perform(arranged.made), n = score.frames, L = new Float32Array(n), R = new Float32Array(n), first = Math.min(Math.floor(start), Math.floor(n / RATE) - 1) * RATE;
  await begun?.(shown(score, arranged, mute));
  let done = 0;
  const pass = async (from, to) => {
    const renderer = new Renderer(score, arranged.made, from);
    for (let at = from; at < to; at += RATE) {
      const end = Math.min(n, at + RATE), l = L.subarray(at, end), r = R.subarray(at, end);
      renderer.fill(l, r); done += end - at;
      tell(Math.min(1, done / n), "playing");
      if (chunk) await chunk(l, r, at);
      if (stopped()) return false;
    }
    // (Who began in the middle and who came to it from the beginning are not quite one: one goes over into the other.)
    if (to < n) { const a = new Float32Array(SEAM), b = new Float32Array(SEAM); renderer.fill(a, b); for (let i = 0; i < SEAM; i++) { const g = i / SEAM; L[to + i] = a[i] * (1 - g) + L[to + i] * g; R[to + i] = b[i] * (1 - g) + R[to + i] * g; } const end = Math.min(n, to + RATE); if (chunk) await chunk(L.subarray(to, end), R.subarray(to, end), to); }
    return true;
  };
  if (!(await pass(first, n)) || (first > 0 && !(await pass(0, first)))) return null;
  // (What rings on after the last note is kept as long as there is any of it, and let go.)
  let last = n - 1;
  while (last > RATE && Math.abs(L[last]) < SILENT && Math.abs(R[last]) < SILENT) last--;
  const long = Math.min(n, last + Math.round(AFTER * RATE)), out = { l: L.slice(0, long), r: R.slice(0, long), score }, fade = Math.min(long, Math.round(AFTER * RATE));
  for (let i = 0; i < fade; i++) { const g = i / fade; out.l[long - 1 - i] *= g; out.r[long - 1 - i] *= g; }
  return out;
}
