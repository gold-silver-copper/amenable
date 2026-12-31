// The drums, before anybody plays them: each stroke of Muzyka's kits as a short recording of what it physically is, made once; and
// breaks, which are such strokes played by somebody for two bars, in a room, onto a tape that is pressed too hard. The breaks are then cut like any tape.

import { KITS } from "../players/drums-kits.js";
import { dice, trimmed } from "../players/drums-ring.js";
import { Noise, Room, Svf, clamp, keep, soft } from "../players/dsp.js";
import { RATE } from "../ears/file.js";
import { stays } from "./memento.js";

/** How hard strokes are made; one between two is the nearer, a little louder or softer. */
const FORCES = [0.4, 0.7, 1];
/** Loudness goes by force: 40 dB from the softest to the hardest that is played. */
const loud = (vel) => vel ** 1.55;

/** How loud a stroke is: its loudest 40 ms, its lows for less, as they are to an ear. */
function weight(l, r) {
  const n = Math.round(0.02 * RATE), a = 1 - keep(0.0012, RATE);
  let [low, e, past, best] = [0, 0, 0, 0];
  for (let i = 0; i < l.length && i < RATE; i++) {
    const x = (l[i] + r[i]) / 2;
    low += (x - low) * a; e += (x - 0.55 * low) ** 2 + 0.25 * (l[i] - r[i]) ** 2;
    if (i % n === n - 1) { best = Math.max(best, e + past); past = e; e = 0; }
  }
  return Math.sqrt(Math.max(best, e + past) / (2 * n)) || 1;
}

const made = new Map();
/** What a kit has under a name, or the nearest it has to it. */
const LIKE = { clap: "snare", rim: "snare", ghost: "snare", cow: "bell", perc: "tom", foot: "hat" };
export const drumOf = (kit, hit) => (KITS[kit].hits[hit] ? hit : LIKE[hit] ?? "snare");
/** One stroke, `{ l, r, gain, group }`: `take` tells those of one strength apart. */
export function stroke(kit, name, vel, take = 0) {
  const hit = drumOf(kit, name), drum = KITS[kit].hits[hit], force = FORCES.reduce((a, b) => (Math.abs(b - vel) < Math.abs(a - vel) ? b : a)), which = take % Math.min(3, drum.takes ?? 3), key = `${kit} ${hit} ${force} ${which}`;
  let s = made.get(key);
  if (!s) {
    const { make, d, gain, down = 60 } = drum, sides = trimmed(make(RATE, d, force, 1 + which * 13 + Math.round(force * 50) * 101, 48), RATE, Math.min(60, down)), l = sides[0], r = sides.at(-1);
    let top = 1e-9;
    for (const x of [l, r]) for (let i = 0; i < x.length; i++) top = Math.max(top, Math.abs(x[i]));
    // (What is all point would stand further out than a desk lets it: it is pressed there, not turned down.)
    const punch = d.punch ?? 1, w = gain / weight(l, r), over = clamp((w * top * punch) / 0.95, 1, punch > 1 ? 3 : 1.9), k = Math.min(w, (0.95 * over) / (top * punch)) / 0.95;
    for (const x of new Set([l, r])) for (let i = 0; i < x.length; i++) { const y = x[i] * k * Math.min(1, i / 12) * (punch > 1 ? 1 + (punch - 1) * clamp((0.012 - i / RATE) / 0.007, 0, 1) : 1); x[i] = 0.95 * (over > 1 ? soft(y) : y); }
    stays(l); stays(r);
    made.set(key, (s = stays({ l, r, side: drum.side ?? 0, group: drum.group ?? null, stops: drum.stops ?? 0.03, send: d.send ?? 0.2 })));
  }
  return { ...s, gain: loud(vel) / 0.95 };
}

const breaks = new Map();
/** Those breaks that are kept, in samples: the longest unasked are let go. */
const MOST = 1.6e7;
/**
 * A break as a tape that goes round, `{ l, r, step }`, `step` samples to a sixteenth. `spec` is `{ kit, bpm, steps, hits: [[step, hit, how hard]], worn, seed }`: so whoever has
 * a score can make its breaks again. Its last strokes ring into its beginning.
 */
export function pressed(spec) {
  const key = JSON.stringify(spec);
  let b = breaks.get(key);
  if (!b) {
    let all = 0;
    for (const [k, x] of [...breaks].reverse()) { all += x.l.length; if (all > MOST) breaks.delete(k); }
    b = record(spec);
  } else breaks.delete(key);
  breaks.set(key, b);
  return b;
}
function record({ kit, bpm, steps, hits, worn = 0.4, seed = 1 }) {
  const step = (60 * RATE) / bpm / 4, len = Math.round(step * steps), [l, r, x, y] = [0, 1, 2, 3].map(() => new Float32Array(len)), die = dice(seed), { seconds, dark, size, much } = KITS[kit].room, last = new Map();
  const played = hits.map(([at, hit, vel]) => { const n = last.get(hit) ?? 0; last.set(hit, n + 1); return { at: Math.max(0, Math.round((at + 0.05 * (die() - 0.4) * (at % 4 ? 1 : 0)) * step)), hit, ...stroke(kit, hit, clamp(vel * (0.94 + 0.12 * die()), 0.05, 1), n) }; }).sort((a, b) => a.at - b.at);
  played.forEach((s, i) => {
    // (The pedal shuts what is open, and the beater comes back onto its own head.)
    const next = s.group ? played.slice(i + 1).find((o) => o.group === s.group) : null, end = next ? next.at - s.at : Infinity, stop = keep(s.stops / 3, RATE), n = Math.min(s.l.length, len), gl = s.gain * Math.min(1, 1 - s.side), gr = s.gain * Math.min(1, 1 + s.side);
    let e = 1;
    for (let j = 0, k = s.at; j < n && e > 1e-4; j++) { const u = s.l[j] * gl * e, v = s.r[j] * gr * e; l[k] += u; r[k] += v; x[k] += u * s.send; y[k] += v * s.send; if (++k === len) k = 0; if (j > end) e *= stop; }
  });
  // (Twice round, and the first time is not kept: so the room rings on into its beginning.)
  const room = new Room(RATE, seconds, dark, size), [p, q] = [new Float32Array(len), new Float32Array(len)];
  const tail = Math.min(len, Math.round(seconds * RATE)); room.run(x.subarray(len - tail), y.subarray(len - tail), p, q, 0, tail); p.fill(0); q.fill(0); room.run(x, y, p, q, 0, len);
  const hiss = new Noise(9), tops = [0, 1].map(() => new Svf(RATE, 17500 - 8000 * worn, 0.7)), fall = keep(0.08, RATE), rise = keep(0.002, RATE), L = new Float32Array(len + 4), R = new Float32Array(len + 4);
  let level = 0;
  for (let round = 0; round < 2; round++) for (let i = round ? 0 : Math.max(0, len - 12000); i < len; i++) {
    const a = l[i] + p[i] * much, b = r[i] + q[i] * much, m = Math.max(Math.abs(a), Math.abs(b));
    level = m + (level - m) * (m > level ? rise : fall);
    const g = (1.5 + worn) / (0.35 + level * (0.9 + worn)), z = hiss.next() * 0.0012 * worn, u = tops[0].run(soft(a * g + z)) * 0.8, v = tops[1].run(soft(b * g + z)) * 0.8;
    // (In front of one, not around: a break is narrower than the room it was played in.)
    if (round) { L[i] = 0.85 * u + 0.15 * v; R[i] = 0.85 * v + 0.15 * u; }
  }
  for (const s of [L, R]) for (let i = 0; i < 4; i++) s[len + i] = s[i];
  return stays({ l: stays(L), r: stays(R), step });
}
/** Makes the strokes that may be asked for at any moment, one at a time, for whoever has nothing else to do: so that nobody who puts his hand on it has to wait for a drum. */
export function* warm() {
  const under = ["kick", "snare", "crash"], all = [["break", ["snare", "kick", "ghost", "hat", "ride", "open", "rim", "crash"]], ["metal", ["crash", "kick", "snare"]], ["gabber", ["kick", "clap", "snare", "open", "hat"]], ["tight", ["kick", "snare", "clap", "hat"]], ["press", under], ["studio", ["kick", "snare", "hat", "ghost", "china", "crash", "tom", "floor"]], ["machine", ["kick", "snare", "clap", "hat", "open"]], ["heavy", under], ["blast", ["kick", "snare", "ride"]], ["room", ["rim", "hat", "kick", "snare", "ghost"]], ["wide", ["kick", "snare", "clap", "hat"]], ["dusty", ["kick", "snare", "clap", "hat"]], ["cellar", ["kick", "snare", "hat", "ghost"]], ["wood", ["kick", "snare", "hat", "ghost"]], ["hall", ["kick", "snare", "hat", "ghost"]], ["metal", ["ghost", "hat", "ride"]]];
  for (const [kit, hits] of all) for (const hit of hits) for (const vel of [1, 0.7, 0.4]) for (let take = 0; take < 3; take++) { stroke(kit, hit, vel, take); yield; }
}
