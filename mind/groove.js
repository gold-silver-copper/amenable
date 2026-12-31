// What a drummer and a bass player make up for a phrase: a break of two bars nobody has played before, whose feet go where the song has its own; how it is put together
// again; the beats of machines; and lines for the bass. Steps are sixteenths, `S` of them to a bar: sixteen, or twelve in a waltz.

/** The steps a snare falls on: what a bar leans on. */
export const cracks = (S) => (S === 16 ? [4, 12] : [4, 8]);
const FEET = { 16: [9, 0.4, 2.6, 1.2, 0, 0.5, 2.4, 1.6, 1.8, 0.7, 4.2, 2, 0, 0.6, 1.6, 0.8], 12: [9, 0.4, 2, 0.8, 0, 0.6, 3, 1.4, 0, 0.7, 2.2, 0.9] };
const KITS = ["break", "studio", "metal", "room", "cellar", "wood", "blast", "hall", "tight", "press"];

/** A break: `{ kit, bpm, steps, hits, worn, seed }` (stage/drums.js). `feet` is how much of something low the song has on each step of a bar. */
export function madeBreak(luck, choose, S, feet) {
  const kit = choose("kit", KITS.map((k, i) => [k, i < 6 ? 1.2 : 0.8])), hits = [], ride = luck.pick("hat", "hat", "ride", "open"), every = luck.pick(2, 2, 2, 4, 1), ghosts = luck.between(0.15, 0.6), late = luck.chance(0.55);
  for (let bar = 0; bar < 2; bar++) {
    const at = bar * S, snares = cracks(S).map((s) => at + s);
    // (The last crack of the two bars often comes late, which is what makes one lean forward.)
    if (bar && late) snares[1] += luck.pick(2, -2, 2, 1);
    const kicks = new Set([at]), free = FEET[S].map((w, k) => [k, k && !snares.includes(at + k) ? w * (0.4 + (feet[k] ?? 1)) : 0]);
    for (let n = luck.int(2, 4); n > 0; n--) kicks.add(at + luck.weighed(free));
    for (const k of kicks) hits.push([k, "kick", k % S === 0 ? 1 : luck.between(0.72, 0.95)]);
    for (const s of snares) hits.push([s, "snare", 1]);
    if (bar && luck.chance(0.35)) hits.push([at + S - 1, "snare", 0.75], [at + S - 2, "snare", 0.6]);
    for (let k = 1; k < S; k++) if (!kicks.has(at + k) && !snares.includes(at + k) && luck.chance(k % 2 ? ghosts : ghosts * 0.3)) hits.push([at + k, "ghost", luck.between(0.25, 0.5)]);
    for (let k = 0; k < S; k += every) hits.push([at + k, k === S - 2 && luck.chance(0.5) ? "open" : ride === "open" ? (k % 4 === 2 ? "open" : "hat") : ride, k % 4 ? luck.between(0.4, 0.62) : 0.8]);
  }
  if (luck.chance(0.4)) hits.push([0, "crash", 0.8]);
  return { kit, bpm: luck.int(138, 172), steps: 2 * S, hits: hits.map(([a, b, c]) => [a, b, Math.round(c * 100) / 100]).sort((a, b) => a[0] - b[0]), worn: Math.round(luck.between(0.15, 0.75) * 100) / 100, seed: luck.int(1, 999) };
}

/**
 * How a break is put together again for one bar, by its eighths: `[at, len, src]`, `src` a step of its two bars. Where the bar leans, something of the same kind has to
 * lie: a foot on the one, a crack where the crack is. The rest may come from anywhere; `loose` is how much of it does.
 */
export function line(luck, S, bar, hits, loose) {
  const home = (bar % 2) * S, begins = (what) => hits.filter(([k, hit]) => k % 2 === 0 && hit === what).map(([k]) => k), feet = begins("kick"), snares = begins("snare"), lean = new Set(cracks(S)), out = [];
  const others = Array.from({ length: S }, (_, k) => 2 * k).filter((k) => !snares.includes(k));
  for (let k = 0; k < S; k += 2) {
    let src = home + k;
    if (k === 0) src = luck.chance(loose * 0.6) ? luck.pick(feet) : hits.some(([a, h]) => a === src && h === "kick") ? src : feet[0];
    else if (lean.has(k)) src = snares.length && !snares.includes(src) ? snares[0] : luck.chance(loose) && snares.length ? luck.pick(snares) : src;
    else if (luck.chance(loose)) src = luck.pick(others);
    // (What goes on from where the last piece has come to is no cut.)
    const last = out.at(-1);
    if (last && last[2] + last[1] === src) last[1] += 2; else out.push([k, 2, src]);
  }
  return out;
}

/** A trap beat for a bar: `[step, hit, how hard, semitones]`. */
export function halfBeat(luck, S, i, busy) {
  const out = [[0, "kick", 1, 0], [S === 16 ? 8 : 6, "clap", 0.95, 0], [S === 16 ? 8 : 6, "snare", 0.8, 0]];
  for (const k of S === 16 ? luck.pick([[7], [10], [3, 10], [6, 11], [14], [3, 6]]) : luck.pick([[4], [10], [3, 9]])) out.push([k, "kick", 0.85, 0]);
  const rolls = new Set(); for (let n = luck.int(0, busy > 0.4 ? 3 : 1); n > 0; n--) rolls.add(luck.int(1, S / 2 - 1) * 2);
  for (let k = 0; k < S; k += 2) {
    if (!rolls.has(k)) { out.push([k, k === S - 2 && luck.chance(0.25) ? "open" : "hat", k % 4 ? 0.5 : 0.68, 0]); continue; }
    const n = luck.pick(3, 4, 6, 8), up = luck.pick(0, 5, -5, 12);
    for (let j = 0; j < n; j++) out.push([k + (2 * j) / n, "hat", 0.42 + (0.35 * j) / n, (up * j) / n]);
  }
  if (luck.chance(0.35)) out.push([luck.pick(3, 5, 11, S - 1) % S, luck.pick("rim", "perc", "snap", "cow"), 0.6, 0]);
  return out;
}
/** Feet as fast as they go, and hands between them. */
export function floodBeat(luck, S, i, kind) {
  const out = [];
  for (let k = 0; k < S; k++) {
    if (kind === "blast") out.push([k, k % 2 ? "snare" : "kick", k % 4 ? 0.8 : 1, 0]);
    else out.push([k, "kick", k % 4 ? 0.72 : 1, 0]);
    if (k % 4 === 0) out.push([k, kind === "blast" ? "ride" : "hat", 0.7, 0]);
  }
  if (kind !== "blast") for (const k of cracks(S)) out.push([k, "snare", 1, 0]);
  return out;
}
export function stompBeat(luck, S, i) {
  const out = [];
  for (let k = 0; k < S; k += 4) { out.push([k, "kick", 1, 0], [k + 2, "open", 0.7, 0]); }
  for (const k of cracks(S)) out.push([k, "clap", 0.85, 0]);
  if (i % 2) for (const k of luck.pick([[S - 1], [S - 2, S - 1], [S - 3]])) out.push([k, "kick", 0.85, 0]);
  return out;
}

/** What the bass does in two bars, `[at, len, semitones over the root, slides]`: a rhythm, and where it hops. */
export function bassLine(luck, S, kind, beat) {
  const long = 2 * S, out = [], hop = () => luck.pick(0, 0, 0, 12, 7);
  if (beat === "stomp") { for (let k = 2; k < long; k += 4) out.push([k, 2, 0, false], ...(luck.chance(0.3) ? [[k + 1, 1, 12, false]] : [])); return out; }
  if (kind === "acid") { let k = 0; while (k < long) { const n = luck.pick(1, 1, 1, 2, 2, 3); if (k % S === 0 || luck.chance(0.8)) out.push([k, Math.min(n, long - k), k % S ? luck.pick(0, 0, 12, 12, 7, 10, 3) : 0, luck.chance(0.3)]); k += n; } return out; }
  const shapes = beat === "half" ? [[0, 6, 10], [0, 7], [0, 10, 14], [0, 3, 8]] : [[0, 6, 10], [0, 3, 6, 10], [0, 10], [0], [0, 6, 8, 14], [0, 2, 3, 6, 10, 12]], one = luck.pick(shapes), two = luck.chance(0.5) ? one : luck.pick(shapes);
  const starts = [...one.filter((k) => k < S), ...two.filter((k) => k < S).map((k) => k + S)];
  starts.forEach((k, i) => { const next = starts[i + 1] ?? long, gap = luck.chance(0.35) ? 1 : 0; out.push([k, Math.max(1, next - k - gap), k % S ? hop() : 0, i > 0 && k % S !== 0 && luck.chance(kind === "808" ? 0.45 : 0.25)]); });
  return out;
}
