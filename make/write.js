// A remix as a score: which atoms sound when, how fast and how loud. Nothing sounds here yet (play/render.js). The song's own hook goes through it whole, and comes back; between
// that its atoms are searched for phrases nobody has sung, and all of it stands on the sixteenths of one breakcore beat.

import { clamp, db } from "../players/dsp.js";
import { random } from "../players/random.js";
import { RATE } from "../net/file.js";
import { tune } from "../listen/form.js";
import { climbed, inKey } from "../listen/key.js";
import { seeds } from "./bass.js";
import { singers, sings } from "./held.js";
import { CHARACTERS, groove, kitOf, taped } from "./kit.js";
import { CUTTERS, carved, cutting, hole } from "./knife.js";
import { NAMED, bag, plotted } from "./plot.js";
import { found, rhythm, voices } from "./search.js";

/** The paces of breakcore. */
const SLOWEST = 160, FASTEST = 206;
const mod = (x, n) => ((x % n) + n) % n;

/** How many beats of the remix one of the song's becomes, and how fast those go: near enough that the song is bent by a third or so at most. Seeds that follow each other lie far apart. */
function paced(bpm, seed, luck) {
  const all = [];
  for (const per of [0.5, 1, 2, 4]) for (let to = SLOWEST; to <= FASTEST; to++) { const semis = 12 * Math.log2(to / (bpm * per)); if (semis > -3.95 && semis < 5) all.push({ per, bpm: to, semis, much: Math.exp(-(((semis - 1) / 2.4) ** 2)) }); }
  // (Of a pace that is none of those the nearest is taken.)
  if (!all.length) return [0.5, 1, 2, 4].flatMap((per) => [SLOWEST, FASTEST].map((to) => ({ per, bpm: to, semis: 12 * Math.log2(to / (bpm * per)) }))).reduce((x, y) => (Math.abs(y.semis) < Math.abs(x.semis) ? y : x));
  let left = mod(luck + seed * 0.618034, 1) * all.reduce((s, x) => s + x.much, 0);
  return all.find((x) => (left -= x.much) <= 0) ?? all.at(-1);
}

/** The blocks of the song a remix is made from: its hook, a verse, something else, and where it is quiet; by some luck, so that another seed has others. */
function chosenBlocks({ blocks, like, bars, meter }, rand) {
  if (!blocks.length) { const beat = bars[0]?.beat ?? 0, b = { bar: 0, beat, bars: Math.max(1, Math.min(4, bars.length)), loud: -20, sung: 0, comes: 0, hook: 0, struck: 0 }; return { hook: b, verse: b, other: b, second: b }; }
  const best = (good, luck) => blocks.map((b) => [b, good(b) + luck * rand()]).reduce((x, y) => (y[1] > x[1] ? y : x))[0], far = (b, ...from) => Math.min(...from.map((x) => Math.min(1, Math.abs(x.bar - b.bar) / 8)));
  const hook = best((b) => b.hook, 0.7), second = best((b) => b.hook + 0.8 * far(b, hook), 1.2);
  const verse = best((b) => 1.4 * b.sung - 0.09 * (b.loud - hook.loud) - 1.5 * like(b, hook) + far(b, hook) - (b.loud < hook.loud - 22 ? 3 : 0), 0.9);
  const other = best((b) => 0.05 * (b.loud - hook.loud) - 1.2 * like(b, hook) - 1.2 * like(b, verse) + far(b, hook, verse) + 0.4 * b.sung, 1.1);
  return { hook, verse, other, second };
}

/** `write(heard, seed)`: a score of `heard` (listen/index.js). `ban` and `favour` are numbers of atoms that must not and those that shall be heard. */
export function write(heard, seed, { ban = [], favour = [] } = {}) {
  const wishes = { ban: new Set(ban), favour: new Set(favour) }, { beats, keys, meter, atoms, stems, sung } = heard, song = `${atoms.length}/${beats.length}/${stems.length}`, rand = random(`${song}/${seed}`);
  /** Something from a list that the last seeds had not. */
  const dealt = (all, salt) => { const each = random(`${song}/${salt}`).shuffle(all); return each[mod(seed - 1, each.length)]; };
  const pace = paced(heard.bpm, seed, random(song)()), { per, bpm } = pace, step = (60 * RATE) / bpm / 4, S = 4 * meter, plot = dealt(NAMED, "plot"), seconds = stems.length / RATE;
  const scenes = plotted(plot, rand.fork("plot"), clamp(45 + 0.7 * seconds, 78, 172), (S * step) / RATE), blocks = chosenBlocks(heard, rand.fork("blocks"));
  const events = [], notes = [], lights = [], used = new Map(), pool = voices(heard, wishes), byPart = Object.groupBy(atoms, (a) => a.part);

  /** The sample a beat of the song is on, and also between two. */
  const timeOf = (b) => { const last = beats.length - 2, k = clamp(Math.floor(b), 0, last); return beats[k] + (beats[k + 1] - beats[k]) * (b - k); };

  // ---- The instruments ----
  const kits = [0, 1, 2].map((k) => kitOf(heard, rand.fork(`kit${k}`), dealt(CHARACTERS, `kit${k}`), wishes)), feels = bag(rand.fork("feels"), ["amen", "step", "rush", "amen", "stomp"]), own = kicksOf();
  const tapeOf = (kit, feel) => { const die = rand.fork(`tape${events.length}/${feel}`); return taped(kit, groove(die, feel, meter, own), 2 * S, step, die, { drive: die.between(1.1, 1.7), swing: die.chance(0.3) ? die.between(0.05, 0.14) : 0 }); };
  const main = tapeOf(kits[0], "amen"), grown = seeds(heard, rand.fork("bass"), wishes), held = singers(heard, rand.fork("held"), wishes, sung ? ["vowel", "syllable"] : ["note", "vowel", "chord"]);
  const cutters = bag(rand.fork("cuts"), CUTTERS), basses = bag(rand.fork("basses"), ["reese", "growl", "deep", "run", "torn"]);

  // ---- Where the song is ----
  const speedAt = (b) => (timeOf(b + 0.5) - timeOf(b - 0.5)) / (4 * per * step), chordAt = (b) => keys.chords[clamp(Math.floor(b), 0, keys.chords.length - 1)];
  /** How much of a kick the song has on each sixteenth of a bar, as its hook has it. */
  function kicksOf() {
    const out = new Float64Array(S), low = heard.looks.drums.low, b = blocks.hook, many = Math.max(1, Math.round((b.bars * meter * per) / meter));
    for (let k = 0; k < many * S; k++) { const at = Math.round(timeOf(b.beat + k / 4 / per) / 480); out[k % S] += Math.max(low[at] ?? 0, low[at + 1] ?? 0) / many; }
    const top = Math.max(...out) || 1;
    return out.map((x) => (x > 0.35 * top ? x / top : 0));
  }

  const frame = (at) => Math.round(at * step);
  const put = (e) => { if (e.n > 60 && e.f >= 0) { events.push(e); for (const id of e.atoms ?? []) if (id !== null && id !== undefined) lights.push([e.f, e.n, id]); } };
  /** A layer of the song along its beats, or against them: `piece` as a knife gives it, `from` the beat of the song it is taken from. */
  function reads(piece, from, layer) {
    const { at, long, rev, speed = 1, to } = piece, f = frame(at), n = frame(at + long) - f, whole = long / 4 / per, part = layer.src;
    if (piece.plain) {
      const way = Float64Array.from({ length: Math.ceil(long) + 2 }, (_, k) => timeOf(from + k / 4 / per)), gone = (x) => way[0] + ((way.at(-1) - way[0]) * x) / ((way.length - 1) * step);
      // What must not be heard is left out of it, and what is heard is told to the map.
      const mine = (byPart[part] ?? []).filter((a) => a.at < gone(n) && a.at + a.n > way[0]), frameOf = (x) => { let k = 0; while (k < way.length - 2 && way[k + 1] <= x) k++; return clamp(Math.round((k + (x - way[k]) / (way[k + 1] - way[k])) * step), 0, n); };
      const off = mine.filter((a) => wishes.ban.has(a.id)).map((a) => [frameOf(a.at), frameOf(a.at + a.n)]);
      let start = 0;
      for (const [a, b] of [...off, [n, n]]) { if (a - start > 200) put({ ...layer, f: f + start, n: a - start, way: start ? shifted(way, start) : way, stride: step, into: layer.into ?? 150, edge: layer.edge ?? 240 }); start = Math.max(start, b); }
      for (const a of mine) if (!wishes.ban.has(a.id)) { const x = frameOf(a.at), y = frameOf(a.at + a.n); if (y > x) lights.push([f + x, y - x, a.id]); }
      return;
    }
    const start = timeOf(from), rate = speedAt(from + whole / 2) * speed, mine = (byPart[part] ?? []).find((a) => a.at <= start + 1200 && a.at + a.n > start + 1200);
    if (!allowed(part, start, start + n * rate)) return;
    put({ ...layer, f, n, at: rev ? start + n * rate : start, rate, to: to === undefined ? undefined : speedAt(from) * to, rev, gain: (layer.gain ?? 1) * (piece.gain ?? 1), into: rev ? 200 : 60, edge: Math.min(n >> 2, 300), atoms: mine ? [mine.id] : [] });
  }
  /** Whether nothing that must not be heard lies in a stretch of the song. */
  const allowed = (part, from, to) => !wishes.ban.size || !(byPart[part] ?? []).some((a) => wishes.ban.has(a.id) && a.at < to - 480 && a.at + a.n > from + 480);
  const shifted = (way, by) => { const k = by / step; return Float64Array.from({ length: Math.max(2, Math.ceil(way.length - k)) }, (_, i) => { const x = Math.min(way.length - 1.0001, i + k), j = Math.floor(x); return way[j] + (way[j + 1] - way[j]) * (x - j); }); };

  /** How fast the whole song is read, as a rule. */
  const cruise = speedAt(blocks.hook.beat + 2);
  /** The song from a block on, cut in places, on one or more layers. `turn` is how many beats of it go by before it begins again. */
  function song_(start, long, base, turn, cuts, layers) {
    for (const p of carved(start, start + long, cuts)) {
      // (A piece that goes over the end of what goes round is two.)
      for (let at = p.at, end = p.at + p.long; at < end - 0.001;) {
        const into = (at - p.at) + (p.src - start), here = mod(into / 4 / per, turn), room = p.plain ? (turn - here) * 4 * per : Infinity, many = Math.min(end - at, room);
        for (const layer of layers) reads({ ...p, at, long: many }, base + here, layer);
        at += many;
      }
    }
  }
  /** The drums from a tape, cut in places. */
  function drums(start, long, tape, cuts, layer = {}) {
    for (const p of carved(start, start + long, cuts)) for (let at = p.at, end = p.at + p.long; at < end - 0.001;) {
      const src = mod(p.plain ? at - start : p.src >= 1e4 ? p.src - 1e4 : p.src - start, tape.steps), rate = p.speed ?? 1, many = p.rev || p.to !== undefined ? end - at : Math.min(end - at, (tape.steps - src) / rate), f = frame(at), n = frame(at + many) - f;
      put({ bus: "drums", src: tape, ...layer, f, n, at: Math.round(src * step) + (p.rev ? n * rate : 0), rate, to: p.to, rev: p.rev, gain: (layer.gain ?? 1) * (p.gain ?? 1), into: p.rev ? 120 : 14, edge: Math.min(n >> 2, 180), atoms: tape.atoms.filter((a) => a.at >= src - 0.01 && a.at < src + Math.min(many, 4)).map((a) => a.id).slice(0, 3) });
      at += many;
    }
  }
  const one = (hit, at, vel = 1, more = {}, kit = kits[0]) => { const all = kit.drums[hit], x = all[mod(Math.round(at * 7), all.length)]; put({ bus: "drums", src: x, f: frame(at), n: Math.round((x.l.length - 4) / (more.rate ?? 1)), at: 2, rate: 1, gain: vel ** 1.4, into: 6, edge: 200, atoms: [x.atom], ...more }); };
  /** An atom by itself. */
  function atom(a, at, long, tuned = 0, more = {}) {
    const rate = cruise * 2 ** (tuned / 12), f = frame(at), n = Math.min(Math.round(long * step), Math.floor(a.n / rate));
    put({ bus: "voice", src: a.part, f, n, at: a.at, rate, into: a.struck > 0.4 ? 40 : 160, edge: Math.min(n >> 1, 520), hp: a.part === "voice" ? [130] : undefined, atoms: [a.id], gain: a.part === "voice" ? clamp(db(-19 - a.loud), 0.5, 3) : clamp(db(-21 - a.loud), 0.4, 3), ...more });
  }
  /** The same thing again and again, higher and louder: `sizes` are how long each of them is. */
  function roll(a, at, sizes, { from = 0, steps = 1, gain = [0.5, 1], ...more } = {}) {
    let x = at, k = 0;
    const base = a.midi === null ? null : inKey(a.midi, keys);
    for (const long of sizes) { const semis = base === null ? (from + k * steps) * 1.4 : climbed(base, from + Math.floor(k * steps), keys) - a.midi; atom(a, x, long * 0.94, clamp(semis, -12, 16), { gain: (gain[0] + (gain[1] - gain[0]) * (k / sizes.length)) * clamp(db(-19 - a.loud), 0.5, 3), ...more }); x += long; k++; }
  }

  // ---- The bass ----
  /** Its notes for a bar, on the chords the song has there: `[sixteenth, how long, steps of an octave or fifth up]`. */
  const LINES = {
    hold: [[0, 16, 0]], push: [[0, 3, 0], [3, 3, 0], [6, 2, 12], [8, 3, 0], [11, 3, 0], [14, 2, 7]], answer: [[0, 6, 0], [10, 2, 0], [12, 4, 12]], run: [[0, 2, 0], [2, 2, 12], [4, 2, 0], [6, 2, 7], [8, 2, 0], [10, 2, 12], [12, 1, 0], [13, 1, 0], [14, 2, 10]],
    off: [[2, 2, 0], [6, 2, 0], [10, 2, 0], [14, 1, 12], [15, 1, 0]], dig: [[0, 3, 0], [4, 1, 0], [7, 3, 0], [10, 4, 0], [14, 2, -2]], long: [[0, 10, 0], [10, 6, 5]],
  };
  const lines = bag(rand.fork("lines"), ["push", "answer", "dig", "off", "run", "long"]);
  /** (In the song's own tuning and at the speed it is read: between low E and the E over it.) */
  const lowOf = (b, over = 0) => { const at = keys.tuning + 12 * Math.log2(speedAt(b)), root = chordAt(b).root + at; return root - 12 * Math.floor((root - 28.5) / 12) + over; };
  function bass(start, bars, base, turn, kind, line, heat, vel = 0.9) {
    const die = rand.fork(`bass${start}`);
    for (let bar = 0; bar < bars; bar++) {
      const row = LINES[bar % 4 === 3 && line !== "hold" ? die.pick("run", line, "answer") : line].filter(([x]) => x < S), last = bar % 4 === 3;
      row.forEach(([x, long, over], k) => {
        const at = start + bar * S + x, b = base + mod((bar * S + x) / 4 / per, turn), n = Math.min(long, S - x), slide = k > 0 && kind !== "run" && (over === 12 || die.chance(0.25));
        notes.push({ f: frame(at), n: Math.round(n * step * (kind === "run" ? 0.8 : 0.97)), midi: Math.min(52, lowOf(b, over)), kind, slide, vel: vel * (k ? 0.88 : 1), heat, turns: die.pick(1, 2, 2, 3, 4, last ? 8 : 2) });
      });
    }
  }

  // ---- What is not a note ----
  const noisy = atoms.filter((a) => ["noise", "breath", "crash", "tail"].includes(a.kind) && !wishes.ban.has(a.id) && a.n > 0.12 * RATE).sort((a, b) => b.flat - a.flat).slice(0, 24);
  /** Something of the song's noise, going round, that rises or falls for so many sixteenths. */
  function rises(at, long, way = 1, gain = 0.5) {
    const a = noisy.length ? rand.pick(noisy) : null, die = rand.between(0.6, 1), f = frame(at), n = Math.round(long * step), shape = { bus: "fx", f, n, gain: gain * (a ? clamp(db(-22 - a.loud), 0.5, 14) : 1), into: 600, edge: 900, swell: way * 1.7, hp: way > 0 ? [260, 5200] : [4200, 240], rate: way > 0 ? die : 1.5 * die, to: way > 0 ? 1.9 * die : 0.5 * die, room: 0.35 };
    if (a) { const over = Math.floor(Math.min(1600, a.n / 4)); put({ ...shape, src: a.part, at: a.at + over, loop: [a.at + over, a.at + a.n - 60, over], atoms: [a.id] }); } else { const x = kits[0].drums.crash[0]; put({ ...shape, src: x, at: 4000, loop: [4000, Math.max(8000, Math.min(x.l.length - 60, 20000)), 3000] }); }
  }
  /** What is about to come, heard backwards. */
  const inhales = (at, long, b) => { for (const src of ["bed", "voice"]) { const n = Math.round(long * step), rate = speedAt(b); if (allowed(src, timeOf(b), timeOf(b) + n * rate)) put({ bus: "fx", src, f: frame(at), n, at: timeOf(b) + n * rate, rate, rev: true, swell: 2, gain: 0.7, room: 0.5, into: 400, edge: 160, hp: [180] }); } };
  /** Grains of what rang longest, slowly over each other. */
  function cloud(at, long, b, gain = 0.4) {
    const own = atoms.filter((a) => ["tail", "vowel", "chord", "note"].includes(a.kind) && !wishes.ban.has(a.id) && a.midi !== null && a.n > 0.2 * RATE).sort((x, y) => Math.abs(x.beat - b) - Math.abs(y.beat - b)).slice(0, 24);
    if (!own.length) return;
    for (let x = 0; x < long; x += rand.pick(3, 4, 6)) {
      const a = rand.pick(own), n = Math.round(Math.min(long - x, rand.pick(8, 12, 16)) * step), tuned = inKey(a.midi, keys, chordAt(b + x / 4 / per)) - a.midi + rand.pick(0, 0, 12, -12), over = Math.floor(a.n / 4), rate = cruise * 2 ** (tuned / 12);
      if (n > 6000) put({ bus: "fx", src: a.part, f: frame(at + x), n, at: a.at + over, rate, loop: [a.at + over, a.at + a.n - 40, over], gain: gain * clamp(db(-22 - a.loud), 0.3, 4), pan: rand.between(-0.6, 0.6), into: n >> 2, edge: n >> 1, room: 0.8, echo: 0.2, lp: [2600, 1100], wow: 40, atoms: [a.id] });
    }
  }

  // ---- Phrases of atoms ----
  /** A row of atoms on a rhythm: what they are to sing is what the hook sings, or a turn of the key. */
  function phrase(at, long, b, how, more = {}, turned = 0) {
    const die = rand.fork(`phrase${at}`), places = rhythm(die, long, how), chord = (k) => chordAt(b + places[k].at / 4 / per), shape = die.pick([0, 1, 2, 1], [0, 2, 4, 2], [4, 2, 1, 0], [0, 0, 2, 4], [2, 1, 0, 4]), line = blocks.hookTune, home = line.length ? line[0].midi : 62, here = mod(b - blocks.hook.beat, blocks.hook.bars * meter);
    const asked = places.map(({ at: x, long: n }, k) => { const sings = line.length ? line.reduce((p, q) => (Math.abs(q.at - here - x / 4 / per) < Math.abs(p.at - here - x / 4 / per) ? q : p)).midi : climbed(inKey(home, keys), shape[k % 4], keys); return { long: (n * step) / RATE, midi: turned ? climbed(inKey(sings, keys), turned, keys) : sings, struck: k === 0 || n < 2 }; });
    const row = found(pool, asked, { keys, used, favour: wishes.favour, rand: die, chordAt: chord });
    row.forEach(({ a, tune: t }, k) => { const { at: x, long: n } = places[k]; atom(a, at + x, n * (n > 2 ? 0.97 : 0.9), t, { room: 0.08, echo: k === row.length - 1 ? 0.4 : 0.05, ...more }); });
    return { row, places };
  }
  /** The same row again, its end changed. */
  function repeats({ row, places }, at, more = {}) { row.forEach(({ a, tune: t }, k) => { const { at: x, long: n } = places[k]; if (k < row.length - 1) atom(a, at + x, n * 0.95, t, { room: 0.08, ...more }); else roll(a, at + x, Array.from({ length: Math.max(2, Math.round(n * 2)) }, () => n / Math.max(2, Math.round(n * 2))), { from: 0, steps: 1, gain: [0.7, 1], ...more }); }); }

  blocks.hookTune = tune(atoms, blocks.hook.beat, blocks.hook.beat + blocks.hook.bars * meter, sung);
  const strong = (b, long) => { const all = pool.filter((a) => a.beat >= b - 0.1 && a.beat < b + long); return (all.length ? all : pool).reduce((x, y) => (y.loud + 6 * y.struck + 30 * wishes.favour.has(y.id) > x.loud + 6 * x.struck + 30 * wishes.favour.has(x.id) ? y : x), (all.length ? all : pool)[0]); };
  /** What of the song is heard where all of it is: it gives way to the drums and the bass of the remix. */
  const VOICE = { bus: "voice", src: "voice", hp: [120], room: 0.05, echo: 0.03 }, BED = { bus: "bed", src: "bed", hp: [150] }, WHOLE = [VOICE, { ...BED, hp: [40] }, { bus: "bed", src: "drums" }];

  // ---- The scenes ----
  let at = 0, hooks = 0, turnAbout = 0;
  const cutFor = (x, long) => { let name = cutters(); if (name === "brake" && long > 4) name = "zoom"; return cutting(name, rand, x, long); };
  /** Cuts for a scene: the more of them the denser it is, and most where four bars end. */
  function cutsFor(start, bars, much, first = 0) {
    const out = [];
    for (let bar = first; bar < bars; bar++) {
      const x = start + bar * S, end = bar % 4 === 3;
      if (rand() < (end ? 0.55 + much : 0.75 * much)) { const long = end ? rand.pick(4, 4, 8) : rand.pick(2, 4); out.push(cutFor(x + S - long, long)); }
      if (rand() < 0.5 * (much - 0.3)) out.push(cutFor(x + rand.pick(2, 4, 6), rand.pick(2, 4)));
    }
    return tidied(out);
  }
  /** (Of two that stand over each other the later goes.) */
  const tidied = (all) => all.sort((a, b) => a.from - b.from).filter((c, k, row) => !row.slice(0, k).some((o) => o.to > c.from + 0.01 && !(o.gone)) || ((c.gone = true), false));
  /** Cuts in a break: its snares stay where they are but for the end of four bars; about them it is dealt anew. */
  function broken(start, bars, tape, much) {
    const out = [];
    for (let bar = 0; bar < bars; bar++) {
      const x = start + bar * S, end = bar % 4 === 3;
      if (end) { const long = rand.pick(4, 4, bar % 8 === 7 ? 8 : 4), name = rand.pick(["stutter", "stairs", "zoom", "stagger", "deal", "mirror", "double"]); out.push(cutting(name, rand, x + S - long, long)); }
      for (let slot = 0; slot < S / 2 - (end ? 4 : 0); slot++) {
        const y = x + slot * 2, back = tape.hits.some((h) => h.hit === "snare" && Math.floor(h.at / 2) === Math.floor(mod(y - start, tape.steps) / 2));
        if (rand() > much * (back ? 0.35 : 0.6)) continue;
        // (Past ten thousand a place is one on the tape itself.)
        if (back) out.push(cutting(rand.pick(["stutter", "stutter", "stairs"]), rand, y, 2)); else { const src = 1e4 + 2 * rand.int(0, tape.steps / 2 - 1); out.push(Object.assign(rand.chance(0.3) ? [{ at: y, long: 1, src }, { at: y + 1, long: 1, src }] : [{ at: y, long: 2, src, rev: rand.chance(0.16) }], { from: y, to: y + 2 })); }
      }
    }
    return tidied(out);
  }
  const FEEL = () => tapeOf(kits[rand.pick(0, 0, 1, 2)], feels());
  const base = ({ of }) => (of === "hook" ? (hooks % 3 === 2 ? blocks.second : blocks.hook) : blocks[of]);
  /** How many beats of the song go by from a block on before it begins again: as far as it keeps time and is as loud. */
  const turnOf = (b) => { const next = heard.blocks.find((x) => x.bar === b.bar + b.bars); return (next && next.beat === b.beat + b.bars * meter && next.loud > b.loud - 6 && per <= 1 ? 2 : 1) * b.bars * meter; };

  const DOES = {
    open(s, b, turn, start, long) {
      const last = start + long;
      if (s.way === "worn") {
        song_(start, long, b.beat, turn, [hole(last - 2, 2)], WHOLE.map((x) => ({ ...x, hp: [180, 90], lp: [900, 5200], wow: 55, crush: 1, room: 0.12 })));
        rises(last - 2 * S, 2 * S - 2, 1, 0.3);
      } else if (s.way === "words") {
        for (let bar = 0; bar < s.bars; bar++) phrase(start + bar * S, bar < s.bars / 2 ? S / 2 : S, b.beat + mod((bar * meter) / per, turn), bar < s.bars / 2 ? "calm" : "walking", { echo: 0.45, room: 0.25 });
        cloud(start, long, b.beat, 0.5);
        song_(start + long / 2, long / 2, b.beat, turn, [hole(last - 2, 2)], [{ ...BED, lp: [400, 2600], wow: 40 }]);
      } else {
        drums(start, long, main, [hole(last - 2, 2)], { lp: [420, 2600], hp: [120], room: 0.3 });
        song_(start, long, b.beat, turn, [hole(last - 2, 2)], [{ ...VOICE, room: 0.25, echo: 0.2 }, { ...BED, lp: [700, 2200], wow: 30 }]);
      }
    },
    lift(s, b, turn, start, long) {
      // (The next scene begins on the first word of the hook: what is sung just before that leads into it.)
      const next = base({ of: "hook" }), gap = rand.pick(2, 4, 4), end = start + long, go = end - gap, a = strong(next.beat, 2), sizes = []; let left = long - gap;
      for (let k = 0; left > 0.01; k++) { const share = 1 - left / (long - gap), each = Math.min(left, share < 0.5 ? 4 : share < 0.75 ? 2 : share < 0.9 ? 1 : 0.5); sizes.push(each); left -= each; }
      if (s.way === "stairs" && a) { roll(a, start, sizes, { steps: 7 / sizes.length, gain: [0.35, 0.9], echo: 0.2, hp: [150, 900] }); song_(start, long - gap, b.beat, turn, [], [{ ...BED, lp: [600, 6000], hp: [150, 500] }]); drums(start, long - gap, main, [], { hp: [900, 180], gain: 0.7 }); }
      else if (s.way === "opens") { song_(start, long - gap, b.beat, turn, cutsFor(start, s.bars, 0.25), [{ ...VOICE, hp: [120, 1400] }, { ...BED, hp: [160, 1800] }]); drums(start, long - gap, main, [], { lp: [500, 14000] }); let x = start + long / 2; for (const k of sizes.slice(sizes.length >> 1)) { if (x >= go) break; one("snare", x, 0.35 + (0.6 * (x - start)) / long, { rate: 1 + (0.6 * (x - start)) / long }); x += Math.min(2, k); } }
      else if (s.way === "zoom") { let x = start; for (const each of zooming(long - gap)) { song_(x, each, b.beat, turn, [], [VOICE, { ...BED, hp: [150] }]); x += each; } drums(start, long - gap, main, [Object.assign([...zoomed(start, long - gap)], { from: start, to: go })], { gain: 0.8 }); }
      else if (s.way === "vanish") { cloud(start, long - gap, b.beat, 0.5); phrase(start, Math.min(S, long - gap), b.beat, "calm", { echo: 0.5, room: 0.35 }); song_(start + S, Math.max(0, long - gap - S), b.beat, turn, [], [{ ...VOICE, room: 0.3, echo: 0.3 }]); }
      else { let x = start; sizes.forEach((each, k) => { for (let y = 0; y < each; y += Math.min(each, 2)) one(k % 3 === 2 ? "tick" : "snare", x + y, 0.3 + (0.65 * k) / sizes.length, { rate: 0.8 + (0.9 * k) / sizes.length, room: 0.15 }, kits[1]); x += each; }); for (let y = 0; y < long - gap; y += 4) one("kick", start + y, 0.8); song_(start, long - gap, b.beat, turn, cutsFor(start, s.bars, 0.4), [{ ...VOICE, gain: 0.9 }, { ...BED, hp: [150, 900] }]); }
      if (s.way !== "vanish") rises(start, long - gap, 1, 0.45);
      if (rand.chance(0.6)) inhales(end - Math.min(8, long / 2), Math.min(8, long / 2), next.beat);
      if (rand.chance(0.7) && next.beat * per >= 1) song_(go, gap, next.beat - gap / 4 / per, gap / 4 / per, [], [{ ...VOICE, gain: 1.1, room: 0.25, echo: 0.25 }]);
    },
    hook(s, b, turn, start, long) {
      // Said plainly first: four bars of it whole. The knife comes later, and takes more each time.
      const much = clamp(0.1 + 0.09 * hooks, 0.1, 0.42), cuts = cutsFor(start, s.bars, much, 3), shared = cuts.filter(() => rand.chance(0.55)), kind = basses(), line = lines();
      // From the fifth bar on, the singer is now and then taken at her word: a bar of the hook is put together anew from syllables.
      const anew = sung ? Array.from({ length: s.bars }, (_, bar) => bar).filter((bar) => bar > 3 && (bar % 4 === 2 || (bar % 8 === 5 && hooks)) && rand.chance(0.7)) : [];
      song_(start, long, b.beat, turn, cuts, [BED]);
      song_(start, long, b.beat, turn, [...cuts.filter((c) => !anew.some((bar) => c.to > start + bar * S && c.from < start + (bar + 1) * S)), ...anew.map((bar) => hole(start + bar * S, S))], [VOICE]);
      for (const bar of anew) phrase(start + bar * S, S, b.beat + mod((bar * meter) / per, turn), rand.pick("walking", "quick"), { echo: 0.12 });
      for (let k = 0; k < s.bars; k += 8) {
        const x = start + k * S, many = Math.min(8, s.bars - k), tape = k === 0 && !hooks ? main : FEEL(), inside = shared.filter((c) => c.from >= x && c.to <= x + many * S);
        drums(x, many * S, tape, tidied([...inside, ...broken(x, many, tape, 0.18 + 0.12 * (k > 0) + 0.05 * hooks)]));
        one("crash", x, 0.9);
        bass(x, many, b.beat + mod((k * meter) / per, turn), turn, k ? basses() : kind, k ? lines() : line, 0.9);
        // Over the second half somebody answers in the gaps of the first.
        if (k && sung) for (let bar = 3; bar < many; bar += 4) phrase(x + bar * S + S / 2, S / 2, b.beat + mod(((k + bar) * meter) / per, turn), "quick", { gain: 0.5, pan: rand.pick(-0.4, 0.4), echo: 0.3 }, 2);
      }
      hooks++;
    },
    talk(s, b, turn, start, long) {
      const tape = FEEL(), kind = basses(), first = rand.chance(0.5) ? 0 : 1;
      let once = null;
      for (let bar = 0; bar < s.bars; bar++) {
        const x = start + bar * S, here = b.beat + mod((bar * meter) / per, turn);
        // One bar the song asks, and the next its own syllables answer it with something else.
        if (bar % 2 === first) { song_(x, S, here, turn, bar % 4 === 3 ? [cutFor(x + S - 4, 4)] : [], [VOICE, BED]); drums(x, S, tape, bar > 3 ? broken(x, 1, tape, 0.25) : []); }
        else {
          song_(x, S, here, turn, [], [{ ...BED, gain: sung ? 0.6 : 0.3, hp: [220] }]);
          if (once && bar % 8 >= 4 && rand.chance(0.7)) { repeats(once, x); once = null; } else { const p = phrase(x, S, here, bar < 4 ? "walking" : "quick"); once ??= p; }
          drums(x, S, tape, [...broken(x, 1, tape, 0.7)]);
        }
      }
      bass(start, s.bars, b.beat, turn, kind, lines(), 0.8); one("crash", start, 0.8);
    },
    tear(s, b, turn, start, long) {
      for (let k = 0; k < s.bars; k += 4) {
        const x = start + k * S, many = Math.min(4, s.bars - k), tape = tapeOf(rand.pick(kits), rand.pick("rush", "amen", "blast")), h = blocks.hook;
        drums(x, many * S, tape, broken(x, many, tape, 0.95)); one("crash", x, 1);
        for (let bar = 0; bar < many; bar++) {
          const y = x + bar * S, here = b.beat + mod(((k + bar) * meter) / per, turn);
          // Every fourth bar is the hook, or half of it: one always knows which song this is.
          if (bar === 3 || (bar === 1 && rand.chance(0.4))) song_(y, S, h.beat + mod((bar * meter) / per, h.bars * meter), h.bars * meter, [cutFor(y + S / 2, S / 2)], [VOICE, BED]);
          else { phrase(y, S, here, "quick", bar % 2 ? { crush: rand.pick(1, 1, 3) } : {}, rand.pick(0, 0, 2, -3)); song_(y, S, here, turn, [cutting("deal", rand, y, S)], [{ ...BED, gain: 0.75 }]); }
        }
        bass(x, many, b.beat, turn, rand.pick("torn", "growl"), lines(), 1);
        turnAbout++;
      }
    },
    tune(s, b, turn, start, long) {
      // One held note of the song learns the tune of its hook.
      const tape = tapeOf(kits[turnAbout++ % 3], rand.pick("step", "amen")), who = held.length ? held[mod(seed + turnAbout, held.length)] : null, line = blocks.hookTune.filter((x) => x.at < turnOf(blocks.hook)), h = blocks.hook, many = h.bars * meter * 4 * per;
      song_(start, long, h.beat, h.bars * meter, [], [{ ...BED, gain: 0.8, lp: [1500, 6000], wow: 20 }]);
      drums(start, long, tape, broken(start, s.bars, tape, 0.3), { hp: [90] }); one("crash", start, 0.7);
      bass(start, s.bars, h.beat, h.bars * meter, rand.pick("deep", "reese"), "long", 0.6);
      if (!who || line.length < 4) { for (let bar = 0; bar < s.bars; bar++) phrase(start + bar * S, S, h.beat + mod((bar * meter) / per, h.bars * meter), bar % 2 ? "walking" : "calm", { room: 0.2, echo: 0.3 }); return; }
      const mid = line.map((x) => x.midi).sort((x, y) => x - y)[line.length >> 1], lift = 12 * Math.round((who.a.midi + rand.pick(0, 5) - mid) / 12), third = rand.pick(2, -3, 4);
      for (let x = 0, round = 0; x < long; x += many, round++) for (const [k, note] of line.entries()) {
        const y = x + note.at * 4 * per, n = Math.max(1, Math.min(6, note.long * 4 * per)) * (round % 2 && k % 3 === 2 ? 0.5 : 0.92);
        if (y >= long) break;
        const midi = inKey(note.midi, keys, null) + lift, sung = { bus: "voice", gain: clamp(db(-19 - who.a.loud), 0.4, 4), echo: 0.22, room: 0.14, hp: [140] };
        put(sings(who, midi, frame(start + y), Math.round(Math.min(n, long - y) * step), cruise, sung));
        // The second time with a second voice, a third off.
        if (round || s.bars > 8) put(sings(who, climbed(midi, third, keys), frame(start + y), Math.round(Math.min(n, long - y) * step), cruise, { ...sung, gain: sung.gain * 0.45, pan: 0.4 }));
        if (n >= 3 && round % 2) put({ ...sings(who, midi + 12, frame(start + y + n / 2), Math.round(step * 0.45), cruise, sung), pan: -0.4 });
      }
    },
    half(s, b, turn, start, long) {
      const tape = tapeOf(kits[mod(seed, 3)], "half");
      const cuts = cutsFor(start, s.bars, 0.15, 1), pairs = Array.from({ length: s.bars }, (_, bar) => bar).filter((bar) => bar % 4 > 1);
      song_(start, long, b.beat, turn, cuts, [{ ...BED, lp: [2400, 5200] }]);
      // Two bars are sung as they are, and two are what an ad-lib makes of them.
      song_(start, long, b.beat, turn, [...cuts.filter((c) => !pairs.some((bar) => c.to > start + bar * S && c.from < start + (bar + 1) * S)), ...pairs.map((bar) => hole(start + bar * S, S))], [{ ...VOICE, room: 0.16, echo: 0.12 }]);
      for (const bar of pairs) phrase(start + bar * S, S, b.beat + mod((bar * meter) / per, turn), bar % 4 === 2 ? "calm" : "walking", { gain: 0.9, echo: 0.3, room: 0.16 }, bar % 8 > 4 ? -2 : 0);
      drums(start, long, tape, [], {}); one("crash", start, 0.7, {}, kits[1]);
      bass(start, s.bars, b.beat, turn, "deep", rand.pick("dig", "answer"), 0.75, 1);
      // Hats that roll in threes and in thirty-seconds.
      for (let bar = 0; bar < s.bars; bar++) if (rand.chance(0.65)) { const x = start + bar * S + (rand.pick(4, 8, 12) % S), each = rand.pick(0.5, 2 / 3, 1 / 3), many = Math.round(rand.pick(2, 4) / each), way = rand.pick(0, 0.03, -0.02); for (let k = 0; k < many; k++) one("hat", x + k * each, 0.5 + (0.4 * k) / many, { rate: 1 + way * k, pan: 0.25 }); }
    },
    breath(s, b, turn, start, long) {
      const clear = { ...VOICE, room: 0.22, echo: 0.1, gain: 1 };
      if (s.way === "cloud") { cloud(start, long, b.beat, 0.7); song_(start, long, b.beat, turn, [], [clear, { ...BED, lp: [500, 1600], wow: 45, gain: 0.7 }]); }
      else if (s.way === "held" && held.length) {
        song_(start, long, b.beat, turn, [], [clear, { ...BED, lp: [700, 2400], wow: 30 }]);
        for (let bar = 0; bar < s.bars; bar += 2) { const who = held[0], c = chordAt(b.beat + mod((bar * meter) / per, turn)); c.tones.forEach((t, k) => { const midi = who.a.midi + mod(t - who.a.midi + 6, 12) - 6; put(sings(who, Math.round(midi), frame(start + bar * S), Math.round(2 * S * step), speedAt(b.beat), { bus: "fx", gain: 0.35 * clamp(db(-22 - who.a.loud), 0.3, 4), into: 14000, edge: 16000, room: 0.6, lp: [900, 2000], pan: (k - 1) * 0.6, wow: 25 })); }); }
      } else song_(start, long, b.beat, turn, [], [clear, { ...BED, hp: [90], lp: [2200, 5200] }]);
      // (Where the song itself holds its breath there is still air in the room.)
      if (s.way !== "cloud") cloud(start, long, b.beat, 0.35);
      // Somewhere far off the drummer goes on practising.
      if (rand.chance(0.5)) drums(start + long / 2, long / 2 - 2, main, [], { lp: [380, 1300], hp: [140], gain: 0.5, room: 0.4 });
      if (s.bars > 4 || rand.chance(0.5)) phrase(start + long - S, S - 2, b.beat, "calm", { gain: 0.6, echo: 0.6, room: 0.4 });
    },
    sprint(s, b, turn, start, long) {
      const kit = kits[mod(seed + 1, 3)], fast = tapeOf(kit, "stomp"), blast = tapeOf(kits[2], "blast");
      for (let k = 0; k < s.bars; k += 4) {
        const x = start + k * S, many = Math.min(4, s.bars - k), tape = (k / 4) % 2 ? blast : fast;
        const here = b.beat + mod((k * meter) / per, turn), base = b.beat, whole = (k / 4) % 2 === 0;
        // The hook runs over the first four bars; over the next it is only shouted.
        song_(x, many * S, here, turn, cutsFor(x, many, 0.3, 1), whole ? [VOICE, BED] : [BED]);
        if (!whole) for (let bar = 0; bar < many; bar++) phrase(x + bar * S, S, base + mod(((k + bar) * meter) / per, turn), "quick", {});
        drums(x, many * S, tape, broken(x, many, tape, 0.12)); one("crash", x, 1);
        for (let y = 0; y < many * S - 4; y += (k / 4) % 2 ? 2 : 4) one("kick", x + y, 0.85, {}, kit);
        bass(x, many, b.beat, turn, "run", "run", 1);
      }
      const a = strong(b.beat, meter); if (a) roll(a, start + long - 8, [2, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5], { gain: [0.6, 1], steps: 1 });
    },
    out(s, b, turn, start, long) {
      if (s.way === "stop") { song_(start, long - S, b.beat, turn, [], [VOICE, { ...BED, hp: [60] }]); drums(start, long - S, main, [], { lp: [6000, 700] }); for (const layer of [VOICE, BED]) reads({ at: start + long - S, long: S, speed: 1, to: 0.02 }, b.beat + mod((long - S) / 4 / per, turn), { ...layer, room: 0.4 }); }
      else if (s.way === "worn") { song_(start, long, b.beat, turn, [], WHOLE.map((x) => ({ ...x, hp: [120, 260], lp: [5200, 420], wow: 60, room: 0.2, swell: undefined }))); cloud(start + long / 2, long / 2, b.beat, 0.4); }
      else { song_(start, long - S / 2, b.beat, turn, [], [{ ...VOICE, room: 0.35, echo: 0.3 }, { ...BED, lp: [3000, 500], gain: 0.7 }]); const a = strong(b.beat, meter); if (a) for (let k = 0; k < 4; k++) atom(a, start + long - S / 2 + k * 2, 1.8, 0, { gain: 0.7 * 0.6 ** k, room: 0.4, echo: 0.3 }); }
    },
  };
  for (const s of scenes) {
    const b = s.name === "tear" || s.name === "sprint" || s.name === "talk" ? (rand.chance(0.5) ? base(s) : blocks.hook) : base(s), long = s.bars * S;
    Object.assign(s, { from: at, f: frame(at), n: frame(at + long) - frame(at), block: b.bar });
    DOES[s.name](s, b, turnOf(b), at, long);
    at += long;
  }
  events.sort((a, b) => a.f - b.f); notes.sort((a, b) => a.f - b.f); lights.sort((a, b) => a[0] - b[0]);
  const last = frame(at), semis = 12 * Math.log2(speedAt(blocks.hook.beat + 2)), frames = last + Math.round(2.4 * RATE);
  return { seed, bpm, step, meter, per, semis, plot, scenes, events, notes, lights, grown, kits, frames, last, sung, said: told() };
  /** What it did, in a few lines. */
  function told() {
    const bars = scenes.map((s) => `${s.name}${s.way ? ` (${s.way})` : ""} ${s.bars}`).join(", "), played = new Set(lights.map((x) => x[2])), alone = new Set([...used.keys()]);
    return [
      `${heard.keys.name}, ${heard.bpm.toFixed(1)} BPM in ${meter} heard; made ${bpm} BPM, ${semis >= 0 ? "up" : "down"} ${Math.abs(semis).toFixed(1)} semitones`,
      `the plot is "${plot}": ${bars}`,
      `the hook is bar ${blocks.hook.bar + 1} of the song, the verse bar ${blocks.verse.bar + 1}, something else bar ${blocks.other.bar + 1}${sung ? "" : "; nobody sings"}`,
      `${atoms.length} atoms; ${played.size} are heard, ${alone.size} of them in phrases they were searched for`,
      ...kits.map((k, i) => `kit ${i + 1}, ${k.name}: kick ${k.made.kick}; snare ${k.made.snare}; hats ${k.made.hat}`),
      held.length ? `atom ${held[0].a.id} (a ${held[0].a.kind}) is an instrument${grown.atoms.length ? `, and the bass is grown from ${grown.atoms.length} of its notes` : ""}` : "no note was held long enough to be played",
    ];
  }
  /** Pieces that halve: each size fills half of what is left. */
  function zooming(long) { const out = []; for (let left = long, each = S; left > 0.01; each = Math.max(0.5, each / 2)) { if (each > left && each > 0.5) continue; for (let k = Math.max(1, Math.round((each > 0.5 ? left / 2 : left) / each)); k > 0 && left > 0.01; k--) { const x = Math.min(each, left); out.push(x); left -= x; } } return out; }
  function zoomed(start, long) { let x = start; return zooming(long).map((each) => { const p = { at: x, long: each, src: start }; x += each; return p; }); }
}
