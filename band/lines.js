// What each of the band plays, written over what was heard. A line here is a list of notes, `{ at, long, midi, vel }` in the band's
// beats, until `said` makes it a phrase; so a tune can be looked at, answered and led against before anybody has an instrument.
import { phrase } from "../music/index.js";
import { q } from "../music/time.js";
import { SCALES } from "../music/song.js";
import { INSTRUMENTS } from "./cast.js";

const mod = (x, n) => ((x % n) + n) % n;
/** A place in beats that can be held exactly: 48ths. */
export const even = (x) => Math.round(x * 48) / 48;
export const KINDS = { "": [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], dim: [0, 3, 6] };
export const tones = (c) => KINDS[c.kind].map((n) => mod(c.root + n, 12));

/** A note as a step of a key and what it is off by, for who has his `octave`. */
function step(midi, { tonic, scale }, octave) {
  const rel = midi - 12 * (octave + 1) - tonic, oct = Math.floor(rel / 12), r = rel - 12 * oct;
  let k = 0;
  scale.forEach((s, i) => { if (s <= r) k = i; });
  return { degree: 7 * oct + k + 1, ...(r !== scale[k] && { semis: r - scale[k] }) };
}
/** A line as a phrase of so many beats for an instrument (`player` is he, as he stands at the desk): put where he can play it, by octaves and all of it if that will do. */
export function said(line, len, key, name, player, { means, how = {} } = {}) {
  const it = INSTRUMENTS[name], events = [];
  if (!line.length) return phrase([], q(even(len)));
  const out = (by) => line.reduce((s, e) => s + (e.midi + by < it.low || e.midi + by > it.high ? e.long : 0), 0) + Math.abs(by) / 1000, by = [0, 12, -12, 24, -24, 36, -36].reduce((a, b) => (out(b) < out(a) ? b : a));
  const word = means === undefined ? it.means : means;
  for (const e of line) {
    let midi = Math.round(e.midi) + by;
    while (midi < it.low) midi += 12;
    while (midi > it.high) midi -= 12;
    const at = even(e.at), dur = even(Math.min(e.at + e.long, len)) - at;
    if (!(dur > 0) || at < 0 || at >= len) continue;
    events.push({ at: q(at), dur: q(even(dur)), ...step(midi, key, player.octave ?? 4), vel: Math.max(0.05, Math.min(1, e.vel ?? 0.75)), ...(word && { means: word }), ...(it.picked && e.long >= 0.75 && { tone: "tremolo", wob: 4 }), ...(e.slide && { slide: true }), ...(e.mute && it.riff && { mute: true }), ...(e.hard && { hard: true }), ...(e.bend && { bend: e.bend }), ...how });
  }
  return phrase(events.sort((a, b) => a.at - b.at), q(even(len)));
}

/** What was heard of a stretch of the song, as the band has it: `up` semitones higher, `double` beats to one. Only notes one can be `sure` of. */
export function tuneFrom({ notes }, grid, beat, { up, double, sure = 0.42 }) {
  return notes.filter((e) => e.sure >= sure).map((e) => ({ at: ((e.at - beat * grid) * double) / grid, long: (e.long * double) / grid, midi: e.midi + up, vel: 0.62 + 0.25 * Math.min(1, e.long / grid) + (e.at % grid === 0 ? 0.08 : 0), sure: e.sure }));
}
/** The chords of a stretch, one after another: `{ at, long, root, kind, sure }`. */
export function chordsFrom(chords, beat, beats, { up, double }) {
  const out = [];
  for (let i = 0; i < beats; i++) {
    const c = chords[Math.min(chords.length - 1, beat + i)] ?? { root: 0, kind: "5", sure: 0 }, last = out.at(-1), root = mod(c.root + up, 12);
    if (last && last.root === root && last.kind === c.kind) last.long += double; else out.push({ at: i * double, long: double, root, kind: c.kind, sure: c.sure });
  }
  return out;
}
const chordAt = (chords, at) => chords.findLast((c) => c.at <= at + 1e-6) ?? chords[0];
/** The chords as degrees, for a performer who wants to know what rubs. */
export const ground = (chords, len, key) => phrase(chords.map((c) => ({ at: q(even(c.at)), dur: q(even(c.long)), chord: tones(c).map((pc) => step(60 + pc, key, 4).degree), vel: 0.7 })), q(even(len)));

/**
 * Other chords under the same tune: for each that stands long enough one of the key that has the notes the tune leans on in it, moves the bass well, and is not the one that was there.
 * One that the tune says nothing about, or that nothing better is found for, stays.
 */
export function reharmonised(chords, tune, key, rand, much = 0.6) {
  const own = key.scale.map((s, i) => { const root = mod(key.tonic + s, 12), third = mod(key.scale[(i + 2) % 7] - s, 12), fifth = mod(key.scale[(i + 4) % 7] - s, 12), seventh = mod(key.scale[(i + 6) % 7] - s, 12); return { root, kind: fifth === 6 ? "dim" : third === 4 ? (seventh === 11 ? "maj7" : "") : seventh === 10 ? "m7" : "m" }; }).filter((c) => c.kind !== "dim");
  const minor = key.scale[2] === 3, five = { root: mod(key.tonic + 7, 12), kind: "7" };
  let before = null;
  return chords.flatMap((c, i) => {
    const over = tune.filter((e) => e.at < c.at + c.long && e.at + e.long > c.at), long = over.reduce((s, e) => s + e.long, 0), next = chords[i + 1];
    const fits = (x) => over.reduce((s, e) => { const pc = mod(e.midi, 12), t = tones(x); return s + e.long * (t.includes(pc) ? 1 : t.some((n) => mod(pc - n, 12) === 1) ? -1.2 : 0); }, 0) / (long || 1);
    const was = fits(c);
    let best = c;
    if (c.long >= 2 && long > 0 && rand.chance(much)) {
      let score = was - 0.12;
      for (const x of own) {
        if (x.root === c.root) continue;
        const move = before === null ? 0 : mod(x.root - before, 12), s = fits(x) + 0.25 * tones(x).filter((n) => tones(c).includes(n)).length / 3 + ([5, 7, 2, 10, 9, 8].includes(move) ? 0.12 : 0) + 0.15 * rand();
        if (s > score) { score = s; best = { ...c, ...x }; }
      }
    }
    before = best.root;
    // (Before it comes home, half of it is what leads there: with the raised seventh, which a minor key has only for that.)
    if (minor && next && next.root === key.tonic && best.long >= 4 && !over.some((e) => e.at + e.long > c.at + c.long / 2 && mod(e.midi - key.tonic, 12) === 10) && rand.chance(much)) return [{ ...best, long: best.long / 2 }, { ...best, ...five, at: best.at + best.long / 2, long: best.long / 2 }];
    return [best];
  });
}

/** Notes of a chord about a middle, each as near as can be to one of the last chord's. */
export function voicings(chords, middle, size = 3) {
  let last = null;
  return chords.map((c) => {
    const pcs = tones(c).slice(0, 4), all = [];
    for (let turn = 0; turn < pcs.length; turn++) for (const base of [middle - 12, middle, middle + 12]) { let m = base + mod(pcs[turn] - base, 12); const v = [m]; for (let i = 1; i < Math.max(size, pcs.length); i++) { const pc = pcs[(turn + i) % pcs.length]; m += mod(pc - m, 12) || 12; v.push(m); } all.push(v); }
    const cost = (v) => 1.4 * Math.abs(v.reduce((a, b) => a + b) / v.length - middle - 3) + (last ? v.reduce((s, m) => s + Math.min(...last.map((o) => Math.abs(o - m))), 0) : 0);
    return (last = all.reduce((a, b) => (cost(b) < cost(a) ? b : a)));
  });
}
/** Chords: held, struck in a rhythm (`x` a sixteenth), or only their edges. */
export function bed(chords, len, middle, { way = "held", rhythm = "x---" } = {}) {
  const all = voicings(chords, middle), out = [];
  chords.forEach((c, i) => {
    if (way === "held") { for (const midi of all[i]) out.push({ at: c.at, long: c.long, midi, vel: 0.68 }); return; }
    for (let s = Math.ceil(c.at * 4 - 1e-6); s < (c.at + c.long) * 4 - 1e-6 && s < len * 4; s++) if (rhythm[s % rhythm.length] !== "-") for (const midi of all[i]) out.push({ at: s / 4, long: way === "stabs" ? 0.25 : 0.5, midi, vel: rhythm[s % rhythm.length] === "X" ? 0.95 : 0.7 });
  });
  return out;
}
/** Chords one note at a time: `order` goes up through them, and over into the next octave. */
export function arp(chords, len, middle, { step: each = 0.5, order = [0, 1, 2, 3, 2, 1], holes = "" } = {}) {
  const all = voicings(chords, middle), out = [];
  for (let i = 0, at = 0; at < len - 1e-6; i++, at = i * each) {
    if (holes && holes[i % holes.length] === "-") continue;
    const k = chords.findLastIndex((c) => c.at <= at + 1e-6), v = all[Math.max(0, k)], n = order[i % order.length];
    out.push({ at, long: each, midi: v[n % v.length] + 12 * Math.floor(n / v.length), vel: i % order.length === 0 ? 0.8 : 0.58 });
  }
  return out;
}

/** A root where a bass has it, near where it was. */
function rooted(pc, last) { let m = 28 + mod(pc - 28, 12); if (last && Math.abs(m + 12 - last) < Math.abs(m - last) && m + 12 <= 43) m += 12; return m; }
/**
 * A new bass under the chords. `long` holds and slides into the next, `run` walks in eighths, `gallop` rides, `off` answers the kick, `trap` falls and slides,
 * `dig` is two notes a bar. `kick` are the beats of a bar on which there is one.
 */
export function bass(chords, len, key, rand, { way = "long", kick = [0, 2.5], bar = 4 } = {}) {
  const out = [];
  let last = 0;
  chords.forEach((c, i) => {
    const root = rooted(c.root, last), next = chords[i + 1] ?? chords[0], to = rooted(next.root, root), end = Math.min(len, c.at + c.long), fifth = root + (KINDS[c.kind][2] ?? 7), third = root + (KINDS[c.kind][1] ?? 7);
    // The note that leads into the next root: a step of the key, or a half one, from the side it comes from.
    const lead = to + (to > root ? -1 : to < root ? (key.scale.includes(mod(to + 1 - key.tonic, 12)) ? 1 : 2) : -5);
    last = root;
    if (way === "long") {
      const stay = c.long > 1.5 ? 1 : c.long / 2;
      out.push({ at: c.at, long: c.long - (c.long > 1 ? stay / 2 : 0), midi: root, vel: 0.95, hard: true }); if (c.long > 1) out.push({ at: end - stay / 2, long: stay / 2, midi: lead, vel: 0.75, slide: true });
    } else if (way === "dig") {
      for (let at = c.at; at < end - 1e-6; at += 2) { const left = Math.min(2, end - at); out.push({ at, long: left * 0.75, midi: root, vel: 0.95, hard: true }, { at: at + left * 0.75, long: left * 0.25, midi: rand.pick(root + 12, fifth, root + 12), vel: 0.7, slide: true }); }
    } else if (way === "trap") {
      let first = true;
      for (let b = Math.floor(c.at / bar); b * bar < end; b++) for (const k of kick) { const at = b * bar + k; if (at < c.at - 1e-6 || at >= end - 1e-6) continue; const more = kick.find((x) => x > k), long = Math.min(end - at, (more ?? bar + kick[0]) - k); out.push({ at, long: long * 0.95, midi: root, vel: first ? 0.98 : 0.85, hard: true, ...(!more && long >= 1 && rand.chance(0.35) && { bend: rand.pick(-12, 12, 7) }) }); first = false; }
      if (first) out.push({ at: c.at, long: c.long, midi: root, vel: 0.9, hard: true });
    } else {
      const walk = rand.pick([0, 12, 0, 7, 3, 0, 12, 7], [0, 0, 12, 0, 7, 0, 3, 7], [0, 7, 12, 7, 0, 7, 3, 0]), says = { run: [0.5, () => true], gallop: [0.25, (s) => s % 4 !== 1], off: [0.5, (s) => s % 2 === 1 || s % 8 === 0] }[way], [each, plays] = says;
      const first = Math.ceil(c.at / each - 1e-6);
      for (let s = first; s * each < end - 1e-6; s++) {
        if (!plays(s)) continue;
        const ends = (s + 1) * each >= end - 1e-6, w = way === "gallop" ? [0, 0, 0, 12][s % 4] : walk[(s - first) % walk.length];
        out.push({ at: s * each, long: each * (way === "off" ? 0.8 : 0.95), midi: ends && c.long >= 2 ? lead : w === 3 ? third : w === 7 ? fifth : root + w, vel: s % (2 / each) === 0 ? 0.95 : 0.75 });
      }
    }
  });
  return out.map((e) => { let m = e.midi; while (m < 28) m += 12; while (m > 52) m -= 12; return { ...e, midi: m }; });
}
/** A riff on the chords' roots with their fifths: `tremolo` a wall that never stops, `chug` under the palm with the kick, `powers` long ones. */
export function riff(chords, len, rand, { way = "tremolo", kick = [0, 0.75, 1.5, 2.5, 3], bar = 4, low = 33 } = {}) {
  const out = [];
  for (const c of chords) {
    const root = low + mod(c.root - low, 12), end = Math.min(len, c.at + c.long), over = [root, root + (c.kind === "dim" ? 6 : 7), root + 12];
    if (way === "tremolo" || way === "powers") {
      const third = way === "tremolo" && c.kind !== "5" && c.kind !== "sus4" ? [root, root + 7, root + 12 + KINDS[c.kind][1]] : over;
      for (const midi of third) out.push({ at: c.at, long: c.long, midi, vel: 0.82 });
    } else {
      for (let s = Math.ceil(c.at * 4 - 1e-6); s < end * 4 - 1e-6; s++) { const b = mod(s / 4, bar), hits = kick.some((k) => Math.abs(k - b) < 0.01); if (hits) for (const midi of over) out.push({ at: s / 4, long: 0.24, midi, vel: 0.95 }); else if (s % 2 === 0 || rand.chance(0.35)) out.push({ at: s / 4, long: 0.24, midi: root, vel: 0.7, mute: true }); }
    }
  }
  return out;
}

/** The nearest note to one that is of a key (or of a chord, `of` its twelve). */
export function nearest(midi, of, way = 0) { for (let d = 0; d < 12; d++) for (const m of way >= 0 ? [midi + d, midi - d] : [midi - d, midi + d]) if (of.includes(mod(m, 12))) return m; return midi; }
export const keyNotes = (key) => key.scale.map((s) => mod(s + key.tonic, 12));
/** Where the tune is silent for so long at least: `[from, to]` in beats. */
export function holes(tune, len, least = 1) { const out = []; let end = 0; for (const e of [...tune].sort((a, b) => a.at - b.at)) { if (e.at - end >= least - 1e-6) out.push([end, e.at]); end = Math.max(end, e.at + e.long); } if (len - end >= least) out.push([end, len]); return out; }

/**
 * Against the tune: `guide` holds a note of each chord that is not the tune's, moving as little as it can and rather against it; `answer` says in each hole what the tune has just said, turned to
 * where the harmony is, or runs to what comes next; `canon` is the tune itself, late, where that does not rub.
 */
export function counter(tune, chords, len, key, rand, { way = "answer", middle = 67, late = 2 } = {}) {
  const own = keyNotes(key), out = [];
  if (way === "guide") {
    let last = middle, was = null;
    for (const c of chords) {
      const over = tune.filter((e) => e.at < c.at + c.long && e.at + e.long > c.at), sung = over.length ? over.reduce((s, e) => s + e.midi * e.long, 0) / over.reduce((s, e) => s + e.long, 0) : was, against = was !== null && sung !== null ? -Math.sign(sung - was) : 0, said = new Set(over.filter((e) => e.long >= 1).map((e) => mod(e.midi, 12))), t = tones(c);
      const all = t.flatMap((pc) => [-12, 0, 12].map((o) => { const m = middle + mod(pc - middle, 12) + o; return { m, cost: Math.abs(m - last) + 0.35 * Math.abs(m - middle) + (said.has(pc) ? 5 : 0) + (against && Math.sign(m - last) === -against ? 2 : 0) + (pc === c.root ? 1.5 : 0) + (m === last ? 1 : 0) }; }));
      const { m } = all.reduce((a, b) => (b.cost < a.cost ? b : a));
      if (c.long >= 3) { const next = nearest(m + rand.pick(2, -2), own); out.push({ at: c.at, long: c.long - 1, midi: m, vel: 0.7, slide: true }, { at: c.at + c.long - 1, long: 1, midi: next, vel: 0.6 }); } else out.push({ at: c.at, long: c.long, midi: m, vel: 0.68 });
      last = m; was = sung;
    }
    return out;
  }
  if (way === "canon") {
    for (const e of tune) { const at = e.at + late; if (at >= len) break; const t = tones(chordAt(chords, at)), pc = mod(e.midi, 12); out.push({ ...e, at, midi: t.includes(pc) || e.long <= 0.5 ? e.midi : nearest(e.midi, t), vel: (e.vel ?? 0.7) * 0.8 }); }
    return out;
  }
  for (const [from, to] of holes(tune, len, 1)) {
    const before = tune.filter((e) => e.at + e.long <= from + 1e-6).slice(-4), next = tune.find((e) => e.at >= to - 1e-6), a = from + (before.length ? Math.min(0.5, (to - from) / 4) : 0);
    if (before.length >= 2 && rand.chance(0.6)) {
      // What he has just said, where the harmony has gone meanwhile, and twice as quick if there is no time for it.
      const t0 = before[0].at, all = before.at(-1).at + before.at(-1).long - t0, k = all <= to - a ? 1 : all / 2 <= to - a ? 0.5 : 0;
      if (k) { const by = rand.pick(0, 12, -12, 0); before.forEach((e, i) => { const at = a + (e.at - t0) * k, end = i === before.length - 1; out.push({ at, long: e.long * k, midi: nearest(e.midi + by, end || e.long >= 1 ? tones(chordAt(chords, at)) : own), vel: 0.72 }); }); continue; }
    }
    const goal = nearest(next?.midi ?? middle, tones(chordAt(chords, Math.min(to, len - 0.01)))), each = to - a > 3 ? 0.5 : 0.25, many = Math.min(12, Math.floor((to - a) / each)), up = rand.chance(0.5) ? 1 : -1;
    let m = goal;
    const run = [];
    for (let i = 0; i < many; i++) { m = nearest(m - up, own, -up); run.unshift(m); }
    run.forEach((midi, i) => out.push({ at: to - (many - i) * each, long: each, midi, vel: 0.5 + (0.3 * i) / many }));
  }
  return out.sort((x, y) => x.at - y.at);
}
/** A tune with something done to it: `octaves`, `picked` (each note over and over), `short`, `thirds` (a second voice a third under it, in the key), `slow` is not asked here. */
export function dressed(tune, key, way) {
  const own = keyNotes(key);
  if (way === "octaves") return tune.flatMap((e) => [e, { ...e, midi: e.midi + 12, vel: (e.vel ?? 0.7) * 0.8 }]);
  if (way === "thirds") return tune.flatMap((e) => { let m = nearest(e.midi - 1, own, -1); m = nearest(m - 1, own, -1); return [e, { ...e, midi: m, vel: (e.vel ?? 0.7) * 0.75 }]; });
  if (way === "picked") return tune.flatMap((e) => { const n = Math.max(1, Math.round(e.long * 4)); return Array.from({ length: n }, (_, i) => ({ ...e, at: e.at + i / 4, long: Math.min(0.25, e.long), vel: (e.vel ?? 0.7) * (i % 4 === 0 ? 1 : 0.72) })); });
  if (way === "short") return tune.map((e) => ({ ...e, long: Math.min(e.long, 0.5) }));
  return tune;
}
export { SCALES };
