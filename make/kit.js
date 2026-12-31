// Drum kits that did not exist: each drum is some of the song's own strokes, cut out, tuned and shaped, with one of Muzyka's modelled drums
// under it, the more of that the less the song has. Then a beat is played on it and recorded, and that tape is what gets cut.

import { Biquad, between, clamp, soft } from "../players/dsp.js";
import { has, struck, weight } from "../players/hit.js";
import { RATE } from "../net/file.js";
import { BANDS, HOP } from "../listen/frames.js";

/** Of each drum: which atoms may be it, how loud it is, how long it may be (seconds), what is cut away under and over it (Hz), how far it is tuned (times), and who stands in under it. */
const DRUMS = {
  kick: { of: ["kick"], or: ["low", "tom"], loud: 0.5, long: 0.26, under: 30, over: 9000, tune: [0.85, 1.15], stands: ["kick"] },
  snare: { of: ["snare"], or: ["tom", "chord"], loud: 0.44, long: 0.24, under: 140, over: 16000, tune: [0.95, 1.4], stands: ["snare", "clap"] },
  ghost: { of: ["snare", "tom"], or: ["note", "chord"], loud: 0.3, long: 0.11, under: 200, over: 11000, tune: [1, 1.5], stands: ["ghost", "snare"] },
  hat: { of: ["hat"], or: ["noise", "breath", "snare"], loud: 0.1, long: 0.07, under: 5200, over: 18000, tune: [0.95, 1.25], stands: ["hat"] },
  open: { of: ["crash", "hat"], or: ["noise", "breath"], loud: 0.12, long: 0.26, under: 4200, over: 18000, tune: [0.9, 1.2], stands: ["open"] },
  crash: { of: ["crash"], or: ["chord", "noise"], loud: 0.2, long: 1.5, under: 500, over: 17000, tune: [0.85, 1.1], stands: ["crash", "china"] },
  tick: { of: ["tom", "note", "syllable"], or: ["chord", "snare"], loud: 0.2, long: 0.12, under: 300, over: 14000, tune: [1, 2], stands: ["rim", "tom", "perc"] },
};
export const ROLES = Object.keys(DRUMS);
/** Muzyka's kits, by what they are like. */
const BODIES = { break: ["break", "studio", "room", "wood"], hard: ["metal", "press", "steel", "tight-heavy", "blast"], machine: ["tight", "machine", "dusty", "wide"], gabber: ["gabber"], heavy: ["heavy", "hall", "dub"], dirt: ["cellar", "dusty", "room"] };
export const CHARACTERS = Object.keys(BODIES);

/** A stroke cut out of the song and made into a drum. */
function shaped(stems, a, { long, under, over, loud }, speed) {
  const n = Math.round(Math.min(long, Math.max(0.05, (a.n / RATE / speed) * 1.3)) * RATE), [x, y] = stems.cut(a.part, a.at - 2, Math.ceil(n * speed) + 8), out = [x, y].map((from) => {
    const to = new Float32Array(n), high = new Biquad(RATE, "high", under, 0.8), low = new Biquad(RATE, "low", over, 0.7), hold = 0.35 * n;
    for (let i = 0; i < n; i++) {
      const p = 2 + i * speed, k = p | 0;
      to[i] = low.run(high.run(between(from, k, p - k))) * Math.min(1, i / 24) * (i < hold ? 1 : Math.exp((-4.5 * (i - hold)) / (n - hold))) * Math.min(1, (n - i) / 200);
    }
    return to;
  });
  const w = weight(out[0], out[1], RATE);
  if (!(w > 1e-5)) return null;
  for (const s of out) for (let i = 0; i < n; i++) s[i] *= loud / w;
  return out;
}

/** How far two atoms are from sounding alike. */
export const apart = (a, b) => { let s = 0; for (let k = 0; k < BANDS; k++) s += (a.bands[k] - b.bands[k]) ** 2; return Math.sqrt(s / BANDS); };

/** The atoms that may be a drum, the best first: well struck, loud, with little else in them, and by some luck. */
function candidates({ atoms, looks }, { of, or }, rand, { ban, favour }) {
  const top = Math.max(-60, ...["voice", "drums", "bed"].map((p) => { let m = -100; for (const x of looks[p].level) if (x > m) m = x; return m; }));
  const rank = (kinds, less) => atoms.filter((a) => kinds.includes(a.kind) && !ban.has(a.id)).map((a) => {
    const t = Math.min(looks.count - 1, Math.round(a.at / HOP) + 2), others = Math.max(...["voice", "drums", "bed"].filter((p) => p !== a.part).map((p) => looks[p].level[t]));
    return { a, good: 1.2 * a.struck + 0.1 * clamp(a.plain, 0, 8) + 0.05 * (a.loud - top) + 0.03 * clamp(a.loud - others, -15, 15) + 1.1 * rand() - less + (favour.has(a.id) ? 6 : 0) };
  });
  return [...rank(of, 0), ...rank(or, 1.6)].sort((x, y) => y.good - x.good);
}

/**
 * A kit for a song: `{ name, drums: { kick: [{ l, r, atom }, ...], ... }, made }`, a few takes of each drum; `made` says of each what it is made of.
 * `wishes` are the atoms that must not and those that should be used.
 */
export function kitOf(heard, rand, character, wishes) {
  const body = rand.pick(BODIES[character]), drums = {}, made = {}, used = new Set();
  for (const role of ROLES) {
    const d = DRUMS[role], all = candidates(heard, d, rand.fork(role), wishes).filter(({ a }) => !used.has(a.id)), first = all[0], who = d.stands.find((x) => has(body, x)) ?? "snare";
    // Its takes are like the first, and yet others: no drummer strikes twice alike.
    const takes = first ? [first, ...all.slice(1, 40).sort((x, y) => apart(first.a, x.a) - x.good - (apart(first.a, y.a) - y.good)).slice(0, 3)] : [];
    const fits = first && d.of.includes(first.a.kind) ? clamp(first.good / 2.2, 0.2, 1) : first ? 0.35 : 0, speed = rand.between(...d.tune), under = fits > 0.7 ? 0.55 : fits > 0.3 ? 0.8 : 1, over = fits ? 0.45 + 0.5 * fits : 0;
    drums[role] = Array.from({ length: Math.max(3, takes.length) }, (_, k) => {
      const own = takes.length ? takes[k % takes.length].a : null, song = own ? shaped(heard.stems, own, d, speed * (1 + 0.02 * (rand() - 0.5))) : null, [bl, br] = struck(body, who, role === "ghost" ? 0.45 : role === "hat" ? 0.7 : 0.9, k % 3, RATE), w = weight(bl, br, RATE) || 1;
      const n = Math.max(bl.length, song?.[0].length ?? 0), l = new Float32Array(n), r = new Float32Array(n), g = (d.loud / w) * under;
      for (let i = 0; i < bl.length; i++) { l[i] = bl[i] * g; r[i] = br[i] * g; }
      if (song) for (let i = 0; i < song[0].length; i++) { l[i] += song[0][i] * over; r[i] += song[1][i] * over; }
      const all = weight(l, r, RATE) || 1;
      for (let i = 0; i < n; i++) { l[i] = 0.98 * soft((l[i] * d.loud) / all); r[i] = 0.98 * soft((r[i] * d.loud) / all); }
      if (own) used.add(own.id);
      return { l, r, atom: own?.id ?? null };
    });
    made[role] = first ? `${takes.length} ${first.a.kind}${takes.length > 1 ? "s" : ""} of the song${under > 0.6 ? ` over a ${body} ${who}` : ""}` : `a ${body} ${who}`;
  }
  return { name: `${character}/${body}`, drums, made };
}

/** How likely a kick is on each sixteenth of a bar of four, and a stroke nobody is meant to notice. */
const KICKS = [1, 0, 0.7, 0.12, 0, 0.05, 0.4, 0.2, 0.15, 0.12, 0.85, 0.5, 0, 0.18, 0.3, 0.1], GHOSTS = [0, 0.3, 0.15, 0.25, 0, 0.35, 0.2, 0.75, 0.1, 0.7, 0.1, 0.3, 0, 0.3, 0.3, 0.65];
/** The ways a beat can go. */
export const FEELS = ["amen", "step", "rush", "stomp", "blast", "half"];
/**
 * Two bars nobody has played before: `[{ at, hit, vel }]`, `at` in sixteenths. The snare answers on the second and the fourth, and the kick goes
 * where the song's own does (`own`, how much of one is on each sixteenth, 0 to 1).
 */
export function groove(rand, feel, meter, own = []) {
  const steps = 4 * meter, out = [], hit = (at, what, vel) => out.push({ at, hit: what, vel });
  const backs = meter === 3 ? rand.pick([4, 8], [4, 10], [6], [8]) : [4, 12], ride = rand.chance(0.4), late = rand.pick(14, 15, 10, 11), dense = rand.between(0.7, 1.2);
  for (let bar = 0; bar < 2; bar++) for (let n = 0; n < steps; n++) {
    const at = bar * steps + n, k = Math.floor((n * 16) / steps), song = own[n] ?? 0, last = bar === 1 && n >= steps - 6;
    const back = backs.includes(n) || (last && meter === 4 && n === late && rand.chance(0.55));
    if (feel === "half") {
      if (n === steps / 2) hit(at, "snare", 1);
      else if (n === 0 || (rand() < 0.35 * KICKS[k] + 0.3 * song && n !== steps / 2)) hit(at, "kick", n ? 0.85 : 1);
      if (n % 2 === 0 || rand.chance(0.35)) hit(at, "hat", n % 4 ? 0.6 : 0.85);
      if (n === steps - 2 && rand.chance(0.6)) hit(at, "open", 0.7);
      if (rand.chance(0.08)) hit(at, "tick", 0.6);
      continue;
    }
    if (feel === "stomp") {
      if (n % 4 === 0 || (n === steps - 2 && bar) || (n % 4 === 3 && rand.chance(0.2))) hit(at, "kick", n % 4 ? 0.8 : 1);
      if (back) hit(at, "snare", 1);
      if (n % 4 === 2) hit(at, "open", 0.8); else if (n % 2) hit(at, "hat", 0.45);
      continue;
    }
    if (feel === "blast") {
      if (n % 4 === 0) hit(at, "kick", 1); else if (n % 4 === 2) hit(at, "snare", backs.includes(n - 2) ? 1 : 0.8); else hit(at, "kick", 0.7);
      if (n % 2 === 0) hit(at, "hat", 0.8);
      continue;
    }
    if (back) hit(at, "snare", 1);
    else if (rand() < clamp(KICKS[k] * dense * 0.85 + 0.45 * song, n ? 0 : 1, 1)) hit(at, "kick", n === 0 ? 1 : 0.8 + 0.15 * rand());
    else if (rand() < GHOSTS[k] * dense * (feel === "step" ? 0.35 : 0.9)) hit(at, "ghost", 0.35 + 0.35 * rand());
    if (feel === "rush" && !back && n % 4 === 3 && rand.chance(0.4)) hit(at, "snare", 0.7);
    if (n % 2 === 0) hit(at, ride && n % 4 === 2 ? "open" : "hat", n % 4 ? 0.65 : 0.9); else if (feel === "step" && rand.chance(0.6)) hit(at, "hat", 0.4);
    if (rand.chance(0.05)) hit(at, "tick", 0.5);
  }
  return out;
}

/** That beat on that kit, recorded: `{ l, r, steps, step, hits }`. It goes round: what rings at its end rings into its beginning. `step` is samples a sixteenth, `drive` how hard it is pressed onto the tape. */
export function taped(kit, hits, steps, step, rand, { drive = 1.3, swing = 0 } = {}) {
  const n = Math.round(steps * step), l = new Float32Array(n + 4), r = new Float32Array(n + 4), turns = {}, atoms = [];
  for (const { at, hit, vel } of hits) {
    const all = kit.drums[hit], k = (turns[hit] = (turns[hit] ?? rand.int(0, 3)) + 1), one = all[k % all.length], from = Math.round((at + (at % 2 ? swing : 0)) * step), g = vel ** 1.5 * (1 + 0.06 * (rand() - 0.5)), dull = vel > 0.75 ? 1 : 0.35 + 0.65 * vel;
    let [a, b] = [0, 0];
    if (one.atom !== null) atoms.push({ at, id: one.atom });
    for (let i = 0, end = Math.min(one.l.length, n); i < end; i++) { a += (one.l[i] - a) * dull; b += (one.r[i] - b) * dull; const p = (from + i) % n; l[p] += a * g; r[p] += b * g; }
  }
  // One tired compressor for all of it, and the tape after that.
  let level = 0;
  const up = 1 - Math.exp(-1 / (0.0015 * RATE)), down = 1 - Math.exp(-1 / (0.09 * RATE));
  for (let round = 0; round < 2; round++) for (let i = 0; i < n; i++) {
    const x = Math.max(Math.abs(l[i]), Math.abs(r[i]));
    level += (x - level) * (x > level ? up : down);
    if (!round) continue;
    const g = (drive * 1.35) / (1 + 1.1 * drive * level);
    l[i] = 0.97 * soft(l[i] * g); r[i] = 0.97 * soft(r[i] * g);
  }
  for (let i = 0; i < 4; i++) { l[n + i] = l[i]; r[n + i] = r[i]; }
  return { l, r, steps, step, hits, atoms };
}
