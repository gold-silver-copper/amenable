// The band leader. He has heard a song (ear/hear.js), has a band (cast.js) and an order of scenes (forms.js), and writes out who
// plays what and when, down to the last note and cut. What comes of it is a song like any other: music/song.js makes a score of it.
//
//   const { made, notes } = arrange(heard, 3, { cast: { tune: "harpsichord" }, mute: ["riff"] })
import { echo, join, phrase, random, rest, room, song } from "../music/index.js";
import { q } from "../music/time.js";
import { clamp } from "../players/dsp.js";
import { deck, sweeps } from "../players/index.js";
import { NAMES } from "../ear/chords.js";
import { SURE, tuneIn } from "../ear/hear.js";
import { BANDS, KITS, SEATS, playerFor, seated } from "./cast.js";
import { blasts, broken, chopped, hands, marched, piece, printed, stomps, strokes, trapped } from "./beats.js";
import { cut, syllable } from "./cuts.js";
import { ENDS, FINALE, LOUD, MIDDLE, ORDERS, QUIET } from "./forms.js";
import { arp, bass, bed, chordsFrom, counter, dressed, ground, keyNotes, nearest, reharmonised, riff, said, tones, tuneFrom } from "./lines.js";
import { takesOf } from "./takes.js";

const mod = (x, n) => ((x % n) + n) % n;
/** How sure chords have to be to be played, and a bass. */
const HARMONY = 0.33, BASS = 0.45;
/** Beats of the band in a whole scene, for bars of four and of three. */
const LONG = { 4: 64, 3: 48 };
/** How fast breakcore goes. */
const SLOWEST = 160, FASTEST = 206;

/**
 * How fast the band plays, how many of its beats are one of the song's, and how many semitones up. The recording is played faster by as much as that is higher, and what is left is found by cutting:
 * the less is left the cleaner it is, and up is better than down.
 */
export function paceOf(bpm, rand) {
  const want = rand.between(164, 198), shy = rand.between(0, 2.2);
  let best = null;
  for (const double of [1, 2]) for (let tempo = SLOWEST; tempo <= FASTEST; tempo++) {
    const faster = tempo / (double * bpm), all = 12 * Math.log2(faster);
    for (let up = -4; up <= 5; up++) {
      const cost = 11 * Math.abs(Math.log(faster / 2 ** (up / 12))) + 0.13 * Math.abs(up - shy) + 0.17 * Math.abs(all) + Math.abs(tempo - want) / 36 + (up < -2 ? 0.4 : 0) + 0.45 * Math.max(0, up - 3);
      if (!best || cost < best.cost) best = { tempo, double, up, faster, cost };
    }
  }
  return best;
}

/** A song and a number as a remix: `{ made, takes, seats, scenes, notes, ... }`. The same is the same, whenever it is asked for. */
export function arrange(heard, seed = 1, { cast = {}, mute = [] } = {}) {
  const { meter, grid, form } = heard, print = [heard.bpm.toFixed(1), heard.key.tonic, form.hook.beat, heard.beats.length, heard.seconds.toFixed(1)].join(" "), its = random(print), rand = random(`${print}/${seed}`), turn = (all, by) => { const k = mod(by, all.length); return [...all.slice(k), ...all.slice(0, k)]; };
  // (Two numbers one after another are two bands in two orders with other scenes: of each list the song has an order of its own, and the number says where it begins.)
  const band = its.shuffle(BANDS)[mod(seed - 1, BANDS.length)], order = its.shuffle(ORDERS)[mod(seed - 1, ORDERS.length)], seats = seated(band, rand.fork("cast"), cast);
  const { tempo, double, up, faster } = paceOf(heard.bpm, rand.fork("pace")), takes = takesOf(heard, { bpm: tempo, double }), whole = LONG[meter], lastBeat = heard.beats.length - 1;

  // ---- What there is of the song ----
  const sung = heard.sung, songBeats = whole / double;
  const known = (part) => { const n = Math.min(songBeats, Math.max(meter, Math.floor((lastBeat - part.beat) / meter) * meter)), t = tuneIn(heard, part.beat, n), chords = heard.chords.slice(part.beat, part.beat + n), low = heard.bass.slice(2 * part.beat, 2 * (part.beat + n)), mean = (all) => all.reduce((s, x) => s + x.sure, 0) / Math.max(1, all.length); return { ...part, n, tune: t.sure >= SURE && t.covers > 0.18, sureTune: t.sure, sureChords: mean(chords), chords: mean(chords) >= HARMONY, bass: mean(low.filter((x) => x.midi)) >= BASS && low.filter((x) => x.midi).length > n }; };
  const parts = Object.fromEntries(["hook", "again", "verse", "other", "quiet"].map((name) => [name, known(form[name])])), partFor = (of, needs) => { const all = [parts[of], parts.hook, parts.again, parts.other, parts.verse]; return (needs && all.find((p) => p[needs])) || parts[of]; };
  const scale = heard.key.scale, keyUp = (by) => ({ tonic: mod(heard.key.tonic + up + by, 12), scale }), written = ({ tonic, scale }) => `${NAMES[tonic].toLowerCase()} ${scale.join(" ")}`;

  // ---- Who is there ----
  const players = {
    voice: deck({ level: 4.5, trim: 0, cut: 110, duck: 0.1, room: -15, echo: -18 }), record: deck({ level: 4, trim: 0, cut: 30, duck: 0.28, room: -24, echo: -30 }), rest: deck({ level: 1.5, trim: 0, cut: 40, duck: 0.28, room: -22, echo: -26 }),
    fx: sweeps({ level: -9 }), ...Object.fromEntries(Object.keys(SEATS).map((seat) => [seat, playerFor(seat, seats[seat])])),
  };
  const kitOf = (seat) => KITS[seats[seat]][0], worn = rand.between(0.2, 0.7), beatOf = () => broken(rand, { pattern: heard.pattern, meter, double });
  const prints = { amen: [beatOf(), beatOf()].map((b) => printed(b, kitOf("amen"), { bpm: rand.between(128, 158), worn })), other: [printed(beatOf(), kitOf("other"), { bpm: rand.between(120, 170), worn: rand.between(0.1, 0.9), room: 0.5 })] };
  const kick = rand.pick([0, 0.75, 2.5], [0, 1.5, 2.5], [0, 0.75, 1.5, 3], [0, 2.25, 3.5], [0, 1.5, 3]).filter((k) => k < meter), rhythms = rand.shuffle(["X--x--x-", "X--x--x---x-x---", "--X---X-", "X-x---x-X---x-x-", "X-----x-"]), orders = rand.shuffle([[0, 1, 2, 3, 2, 1], [0, 2, 1, 3], [3, 2, 1, 0], [0, 1, 2, 4, 3, 2, 1, 2], [0, 3, 1, 3, 2, 3]]), cutters = rand.shuffle(hands.filter((h) => h !== "polite"));

  /** What the band knows of a part of the song, `by` semitones over the rest, for a scene of `len` beats. */
  function material(part, len, by, rand, changed) {
    const { beat } = part, need = len / double, n = Math.min(need, part.n), key = keyUp(by), rises = { up: up + by, double }, round = Math.ceil(need / n);
    const again = (all) => Array.from({ length: round }, (_, i) => all.map((e) => ({ ...e, at: e.at + i * n * double }))).flat().filter((e) => e.at < len);
    const all = tuneIn(heard, beat, n), tune = part.tune ? again(tuneFrom(all, grid, beat, rises)) : [], begins = again(tuneFrom(all, grid, beat, { ...rises, sure: 0 }));
    let chords = part.chords ? again(chordsFrom(heard.chords, beat, n, rises)) : [];
    // (Where only the bass is sure it is fifths over the bass, and nobody says whether they are glad or sad.)
    if (!part.chords && part.bass) {
      const roots = Array.from({ length: n }, (_, i) => { const b = heard.bass[2 * (beat + i)], c = heard.bass[2 * (beat + i) + 1]; return b?.midi && b.sure >= (c?.sure ?? 0) ? b : c?.midi ? c : b; });
      let last = null;
      chords = again(chordsFrom(roots.map((b) => (last = b?.midi && b.sure > BASS ? { root: b.midi % 12, kind: "5", sure: b.sure } : last ?? { root: heard.key.tonic, kind: "5", sure: 0 })), 0, n, rises));
    }
    const plain = chords;
    if (changed && part.chords && tune.length) chords = reharmonised(chords, tune, key, rand, changed);
    return { part, beat, n, len, key, up: up + by, tune, begins: begins.map((e) => e.at), chords, plain, take: (what, colour = "plain") => takes.of(what, beat, n, { up: up + by, colour }).loop(len) };
  }
  /** Syllables that make an instrument: long, sure, and one note each. */
  const syllables = sung ? ["hook", "again", "verse"].flatMap((p) => tuneIn(heard, parts[p].beat, parts[p].n).notes).filter((e) => e.sure > 0.72 && e.long >= grid / 2 && e.long <= 3 * grid).sort((a, b) => b.sure * Math.min(b.long, 6) - a.sure * Math.min(a.long, 6)).slice(0, 6) : [];

  // ---- What each word means ----
  /** Everybody's lines for one way (`who`) of playing a scene. */
  function played(who, m, scene, rand) {
    const { len, key, tune, chords, begins } = m, bars = len / meter, lines = {}, levels = {}, lids = {}, put = (seat, line, opts) => { if (line.length) lines[seat] = said(line, len, key, seats[seat], players[seat], opts); };
    const named = (seat) => (kitOf(seat) === "march" ? { kick: "bass", crash: "cymbal" } : {}), renamed = (line, names) => line.map((e) => ({ ...e, hit: names[e.hit] ?? e.hit })), own = !!chords.length;
    let { voice, record, rest: others } = who;
    // Who does not know the tune does not guess at it: then the recording has it, and the band is about it.
    if (((who.tune || who.hush) && !tune.length && !voice && !record && !others) || (voice && !sung && !heard.guess && !tune.length && !record && !others)) record = who.amen || who.other || who.stomp ? "light" : "worn";
    if (voice && !sung && !heard.guess) voice = null;
    if (voice === "chops" && !syllables.length) voice = who.tune || who.hush || record || others ? null : heard.guess || sung ? "cut" : null;
    const ours = own && !!(who.low || who.deep), clear = (what) => m.take(what, ours ? "light" : "plain"), gentle = (take) => cut(take, rand, { wild: 0.14, deeds: "gentle", starts: begins.length ? begins : null, calm: 6, bar: meter });
    if (record) {
      lines.record = record === "torn" ? cut(clear("song"), rand, { wild: 0.8, deeds: "record", calm: 0.5, bar: meter }) : record === "light" ? gentle(clear("song")) : record === "phone" || record === "worn" ? m.take("song", record) : m.take("song");
      if (record === "lid") lids.record = [0.42, 0.62];
      if (record === "phone") levels.record = -2;
    }
    if (others) lines.rest = others === "torn" ? cut(clear("rest"), rand, { wild: 0.7, deeds: "record", calm: 0.5, bar: meter }) : clear("rest");
    if (voice === "chops") {
      const by = rand.pick(syllables), pitch = by.midi + m.up, take = takes.of("voice", by.at / grid, Math.max(1, Math.ceil((by.long / grid) * 2) / 2), { up: m.up }), steps = rand.pick([0, 1.5, 3, 3.5], [0, 0.75, 1.5, 2.5], [0.5, 1, 2.5, 3], [0, 0.5, 1.5, 2, 3.25]).filter((s) => s < meter), way = [0, 1, 2, 1, 0, 2].map(() => rand.int(0, 3)), out = [];
      for (let b = 0; b < bars; b++) if (b % 4 !== 3 || rand.chance(0.5)) steps.forEach((s, i) => { const at = b * meter + s, c = chords.findLast((c) => c.at <= at + 1e-6), t = c ? tones(c) : keyNotes(key); out.push({ at, long: (steps[i + 1] ?? meter) - s - 0.05, midi: nearest(pitch + [0, 3, 7, -4][way[(b % 2) * 3 + (i % 3)]], t), vel: i ? 0.8 : 0.95 }); });
      lines.voice = syllable({ take, midi: pitch }, out, len); levels.voice = -1.5;
    } else if (voice) {
      const take = m.take("voice"), starts = begins.length ? begins : null;
      lines.voice = voice === "cut" ? cut(take, rand, { wild: 0.5, starts, calm: 1.5, bar: meter }) : voice === "torn" ? cut(take, rand, { wild: 0.85, calm: 0.5, bar: meter }) : gentle(take);
      if (voice === "far") { levels.voice = -6; lids.voice = [0.62, 0.62]; }
    }
    const leads = !!(voice && voice !== "chops") || record || others;
    // (A tune with long rests in it is not left all alone.)
    if (who.hush && tune.length && !leads && !who.bed && !who.arp && !who.amen && !who.other && tune.reduce((s, e) => s + e.long, 0) < 0.55 * len) who = { ...who, bed: "held" };
    if (who.tune && tune.length) {
      const way = who.tune;
      put("tune", dressed(way === "slow" ? tune.filter((e) => e.at < len / 2).map((e) => ({ ...e, at: 2 * e.at, long: 2 * e.long })) : tune, key, way)); if (leads) levels.tune = -4;
    }
    if (who.hush && tune.length) {
      const slow = who.hush === "slow";
      put("hush", dressed(slow ? tune.filter((e) => e.at < len / 2).map((e) => ({ ...e, at: 2 * e.at, long: 2 * e.long })) : tune, key, who.hush), slow ? { means: "sings" } : {}); levels.hush = leads ? -3 : who.amen || who.other || who.tops ? 2.5 : 3;
    }
    if (who.counter && (tune.length || own) && chords.length) {
      const way = who.counter !== "guide" && !tune.length ? "guide" : who.counter;
      // (A canon under chords that stand still is a round; over others it is only late.)
      put("counter", counter(tune.length ? tune : [], chords, len, key, rand, { way, late: meter === 3 ? 3 : 2 * double })); if (leads) levels.counter = -2;
    }
    if (own) {
      const from = scene.record || others || record ? m.plain : chords;
      if (who.bed && m.part.chords) put("bed", bed(from, len, 57, { way: who.bed, rhythm: who.bed === "pulse" ? "X-x-x-x-" : rhythms[scene.i % rhythms.length] }));
      if (who.arp && m.part.chords) put("arp", arp(from, len, 64, { step: who.arp === "quick" ? 0.25 : 0.5, order: orders[(scene.i + (who.arp === "up" ? 0 : 1)) % orders.length], holes: who.arp === "broken" ? "x-xx-xx-" : "" }));
      for (const seat of ["low", "deep"]) if (who[seat]) put(seat, bass(from, len, key, rand, { way: who[seat], kick, bar: meter }));
      if (who.riff) put("riff", riff(from, len, rand, { way: who.riff, kick, bar: meter, low: seats.riff === "black guitars" ? 40 : 31 }));
      if (who.low && who.deep) levels.deep = -4;
    }
    for (const seat of ["amen", "other"]) if (who[seat]) {
      const way = who[seat], reel = prints[seat][scene.i % prints[seat].length], hand = cutters[(scene.i + (way === "torn" ? 1 : 0)) % cutters.length];
      if (way === "blast") lines[seat] = renamed(blasts(bars, meter), kitOf(seat) === "march" ? { ...named(seat), ride: "suspended" } : {});
      else if (way === "march") lines[seat] = renamed(marched(bars, meter), kitOf(seat) === "march" ? {} : { bass: "kick", cymbal: "crash" });
      else if (way === "half") lines[seat] = join(...Array.from({ length: bars }, (_, b) => piece(reel, ((b % 4) * meter) / 2, { long: meter, slow: 2 })));
      else lines[seat] = chopped(reel, bars, meter, rand, way === "polite" ? { wild: 0.2, hand: "polite" } : way === "torn" ? { wild: 0.95, hand } : { wild: 0.6, hand });
      if (who.amen && who.other && seat === "other") levels.other = -4;
    }
    if (who.stomp) { lines.stomp = stomps(bars, meter, rand, who.stomp, kitOf("stomp") === "march" ? "bass" : "kick", kick.map((k) => Math.round(4 * k))); if (who.amen || who.other) levels.stomp = -2; }
    if (who.tops) lines.tops = who.tops === "trap" ? trapped(bars, meter, rand, 0.5) : strokes(bars, meter, { open: (s) => s % 4 === 2 && 0.75, clap: (s) => (meter === 3 ? s === 4 : s % 8 === 4) && 0.85, hat: (s) => s % 2 === 1 && 0.35 });
    return { lines, levels, lids };
  }

  /** Quiet scenes are quiet: everybody's fader goes down by as much, but one or two alone are quiet already. */
  const RIDES = { q: -6, m: -2.5, l: 0, f: 0 }, ridden = (levels, lines, kind) => Object.fromEntries(Object.keys(lines).map((k) => [k, (levels[k] ?? 0) + (kind === "q" && Object.keys(lines).length < 3 ? -2.5 : RIDES[kind])]));
  // ---- The scenes ----
  const listed = (all, by, rand) => { const fit = all.filter((s) => !s.sung || sung || (heard.guess && !QUIET.includes(s))), shuffled = its.fork(all[0].name).shuffle(fit), from = turn(shuffled, by); return () => { const s = from.shift(); from.push(s); return s; }; };
  const next = { q: listed(QUIET, 3 * (seed - 1), rand), m: listed(MIDDLE, 3 * (seed - 1), rand), l: listed(LOUD, 3 * (seed - 1), rand), f: listed(FINALE, seed - 1, rand) };
  const plan = [...order.scenes].map((letter) => { const small = letter.toLowerCase(), scene = next[small](); return { ...scene, kind: small, len: letter === small ? whole / 2 : whole }; });
  const seconds = (beats) => (beats * 60) / tempo, total = () => seconds(plan.reduce((s, x) => s + x.len, 0));
  // (A drop is only loud after something quiet: one of each stays.)
  // As long as the song, about, but no shorter than a minute and no longer than anybody stays.
  const aim = clamp(heard.seconds * rand.between(0.85, 1.05), 62, 185) - 11;
  for (const want of ["m", "q", "l", "m", "q", "l", "l"]) { if (total() <= aim) break; const k = plan.findLastIndex((x, i) => x.kind === want && i > 0 && (want === "m" || plan.filter((y) => y.kind === want).length > 1)); if (k > 0) plan.splice(k, 1); }
  if (total() > aim + 8) for (const x of plan) if (total() > aim + 8 && x.len === whole && x.kind !== "f") x.len = whole / 2;
  while (total() < 50) plan.splice(plan.length - 1, 0, { ...next.l(), kind: "l", len: whole });
  // (A singer who is high already is not lifted out of his voice.)
  const lift = Math.min(rand.pick(1, 2, 2, 3), Math.max(1, 5 - up)), sections = [], scenes = [];
  let louds = 0;
  plan.forEach((scene, i) => {
    const part = partFor(scene.of, scene.needs), by = scene.kind === "f" ? lift : 0, own = rand.fork(`scene ${i}`), alone = !scene.halves.some((h) => h.record || h.rest);
    if (scene.kind === "l") louds++;
    const m = material(part, scene.len, by, own.fork("harmony"), alone && (scene.kind === "f" ? 0.7 : louds > 1 && scene.kind === "l" ? 0.6 : scene.kind === "q" && i > 2 ? 0.5 : 0));
    const at = { ...scene, i, m, by, part }, half = scene.len / 2;
    scenes.push(at);
    scene.halves.forEach((who, h) => {
      const { lines, levels, lids } = played(who, m, at, own.fork(`half ${h}`)), s = { name: scene.name, scene: i, half: h, kind: scene.kind, beats: half, meter, heat: clamp(scene.heat + (h ? 0.04 : 0), 0.3, 1), key: m.key, over: m.chords.length ? ground(m.chords, scene.len, m.key).slice(h * half, (h + 1) * half) : null, lines: {}, levels: ridden(levels, lines, scene.kind), lids, gap: 0, pace: 1, by };
      for (const [seat, line] of Object.entries(lines)) s.lines[seat] = line.slice(q(h * half), q((h + 1) * half));
      if (h === 0 && (scene.kind === "l" || scene.kind === "f")) s.lines.fx = phrase([{ at: q(0), dur: q(1), hit: "boom", vel: 0.8 }, { at: q(0), dur: q(4), hit: "fall", vel: 0.6 }], half);
      if (scene.limps && meter === 4) { const short = (line) => join(...line.bars(4).map((b) => b.take(7 / 2))); for (const seat in s.lines) s.lines[seat] = short(s.lines[seat]); if (s.over) s.over = short(s.over); s.meter = 7 / 2; s.beats = (half / 4) * (7 / 2); }
      sections.push(s);
    });
  });

  // ---- What stands between them ----
  /** The last `beats` of a section by themselves. */
  const tail = (s, beats) => { const at = s.beats - beats, side = (a, b) => ({ ...s, beats: b - a, lines: Object.fromEntries(Object.entries(s.lines).map(([k, l]) => [k, l.slice(q(a), q(b))])), over: s.over?.slice(q(a), q(b)) ?? null, levels: { ...s.levels }, lids: { ...s.lids } }); return at > 0 ? [side(0, at), side(at, s.beats)] : [side(0, s.beats)]; };
  const only = (s, ...seats) => { s.lines = Object.fromEntries(Object.entries(s.lines).filter(([k]) => seats.includes(k))); return s; };
  const lengths = (all, make) => { let at = 0; return join(...all.map((long) => { const x = make(long, at); at += long; return x; })); };
  const turns = {
    slam: (s) => [s],
    hush: (s) => { const [a, b] = tail(s, s.meter); b.gap = rand.pick(1, 2, 2); return [a, b]; },
    breath: (s, to) => {
      // The singer begins before the bar does: he has it for himself.
      const { beat } = to.m, before = s.meter / double;
      if (!sung || beat < before || !Number.isInteger(s.meter)) return null;
      let on = 0; for (let i = beat - Math.ceil(before); i < beat; i++) on += heard.sings[i];
      if (on < 0.3 * before) return null;
      const [a, b] = tail(s, s.meter); b.lines = { voice: takes.of("voice", beat - before, before, { up: to.m.up }) }; b.levels = {}; b.lids = {}; b.by = to.by; b.key = to.m.key; b.over = null; b.heat = 0.8;
      return [a, b];
    },
    stairs: (s) => { const [a, b] = tail(s, 2 * s.meter), reel = prints.amen[0], snare = meter === 3 ? 1 : 1, at = s.meter / 4, steps = [at, at, at, at, at / 2, at / 2, at / 2, at / 2, at / 2, at / 2, at / 2, at / 2]; only(b, "voice", "bed", "record"); b.lines.amen = join(lengths(steps.slice(0, 8), (long, i) => piece(reel, snare, { long, times: 2, up: Math.min(7, i) })), piece(reel, snare, { long: b.beats - 6 * at, times: 16, climb: 12 })); b.lines.fx = phrase([{ at: q(0), dur: q(b.beats), hit: "rise", vel: 0.8 }], b.beats); b.lids.amen = [0.5, 1]; return [a, b]; },
    stop: (s) => { const [a, b] = tail(s, s.meter); b.pace = [1, 1 / 3]; delete b.lines.fx; return [a, b]; },
    zoom: (s, to) => { const [a, b] = tail(s, s.meter), reel = to.m.take("song", "light"), all = Number.isInteger(s.meter) ? [...Array(s.meter - 2).fill(1), 0.5, 0.5, 0.25, 0.25, 0.125, 0.125, 0.125, 0.125] : [1, 1, 0.5, 0.25, 0.25, 0.125, 0.125, 0.125, 0.125]; b.lines = { record: lengths(all, (long) => piece(reel, 0, { long })) }; b.over = null; b.heat = 0.9; return [a, b]; },
    lid: (s) => { const [a, b] = tail(s, 2 * s.meter); for (const seat in b.lines) b.lids[seat] = [b.lids[seat]?.[1] ?? 1, 0.45, 0.2]; return [a, b]; },
    rise: (s) => { const [a, b] = tail(s, 2 * s.meter); b.lines.fx = phrase([{ at: q(0), dur: q(b.beats - 1), hit: "rise", vel: 0.9 }], b.beats); b.gap = 1; delete b.lines.low; delete b.lines.deep; delete b.lines.stomp; return [a, b]; },
    fill: (s) => { const [a, b] = tail(s, s.meter), n = Math.round(4 * s.meter); only(b, "voice"); b.lines.amen = strokes(1, s.meter, { snare: (i) => (i < 4 || i >= n - 2) && 0.8, tom: (i) => i >= 4 && i < 8 && 0.85, floor: (i) => i >= 8 && i < n - 2 && 0.9, kick: (i) => (i % 4 === 0) && 0.8, crash: (i) => i === 0 && 0.6 }); return [a, b]; },
    backwards: (s) => { const [a, b] = tail(s, s.meter); only(b, "voice", "record", "rest", "amen", "other"); let any = false; for (const seat in b.lines) if (b.lines[seat].events.some((e) => e.tape)) { b.lines[seat] = b.lines[seat].reverse(); any = true; } else delete b.lines[seat]; b.over = null; return any ? [a, b] : null; },
    word: (s) => {
      const seat = ["voice", "record", "rest"].find((k) => s.lines[k]?.events.length), m = scenes[s.scene].m;
      if (!seat || !Number.isInteger(s.meter)) return null;
      const reel = m.take({ voice: "voice", record: "song", rest: "rest" }[seat]), end = m.len, near = m.begins.filter((x) => x >= end - 8 && x < end - 1), at = near.length ? Math.round(2 * near.at(-1)) / 2 : end - 2, [a, b] = tail(s, s.meter);
      b.lines = { [seat]: join(...Array.from({ length: s.meter }, (_, i) => piece(reel, at, { long: 1, up: [0, 0, -2, -5][i % 4], loud: 0.95 - 0.12 * i }))) }; b.over = null; return [a, b];
    },
  };
  const into = { up: rand.shuffle(["breath", "stairs", "hush", "zoom", "rise", "fill", "stop", "backwards"]), down: rand.shuffle(["stop", "lid", "word", "slam", "backwards"]) }, all = [], between = [];
  sections.forEach((s, k) => {
    const to = sections[k + 1], turned = to && to.scene !== s.scene;
    if (!turned) { all.push(s); return; }
    const list = to.kind === "l" || to.kind === "f" ? into.up : into.down;
    for (let i = 0; i < list.length; i++) { const name = list[i], made = turns[name](s, scenes[to.scene]); if (made) { list.push(...list.splice(i, 1)); all.push(...made); between.push(name); return; } }
    all.push(s);
  });

  // ---- How it ends ----
  const end = rand.pick(ENDS), last = scenes.at(-1), home = { root: last.m.key.tonic, kind: heard.key.scale[2] === 3 ? "m" : "" }, close = (beats, more) => ({ name: "the end", scene: scenes.length, half: 0, kind: "e", beats, meter, heat: 0.7, key: last.m.key, over: null, lines: {}, levels: {}, lids: {}, gap: 0, pace: 1, by: last.by, ...more });
  const chord = (heat) => { const beats = 2 * meter, c = [{ at: 0, long: beats, ...home, sure: 1 }], s = close(beats, { name: "home", heat, pace: [1, 0.6] }), put = (seat, line) => { s.lines[seat] = said(line, beats, last.m.key, seats[seat], players[seat]); }; if (last.part.chords || last.part.tune) { put("bed", bed(c, beats, 57)); put("low", [{ at: 0, long: beats, midi: 28 + mod(home.root - 28, 12), vel: 0.9 }]); put("hush", arp(c, beats, 69, { step: 1, order: [0, 1, 2, 3, 5, 4, 6, 6] })); if (heat > 0.6) put("riff", riff(c, beats, rand, { way: "tremolo", low: 40 })); } s.lines.amen = strokes(2, meter, { crash: (i, b) => i === 0 && b === 0 && 0.9, kick: (i, b) => i === 0 && b === 0 && 1 }); s.lines.fx = phrase([{ at: q(0), dur: q(2), hit: "boom", vel: 0.9 }], beats); return s; };
  const short = (m, beats) => { const bars = Math.max(meter, beats); return Math.min(bars, m.len); };
  if (end === "chord") all.push(chord(0.95));
  if (end === "alone" && last.part.tune) { const beats = short(last.m, 4 * meter), s = close(beats, { name: "one of them did not notice", heat: 0.34, pace: [0.94, 0.7] }); s.lines.hush = said(last.m.tune.filter((e) => e.at < beats), beats, last.m.key, seats.hush, players.hush); s.levels.hush = 3; all.push(s, chord(0.4)); }
  else if (end === "alone" || end === "telephone") { const beats = short(last.m, 4 * meter); all.push(close(beats, { name: "and the record goes on somewhere", heat: 0.5, pace: [1, 0.55], lines: { record: last.m.take("song", "phone").slice(0, beats) } })); }
  if (end === "cut") { const s = close(2 * meter, { name: "that was all", heat: 1, gap: 2 * meter - 1 }), reel = last.m.take(sung ? "voice" : "song"); s.lines.record = last.m.take("song").slice(0, 2 * meter); s.lines.amen = strokes(2, meter, { kick: (i, b) => i === 0 && b === 0 && 1, snare: (i, b) => i === 0 && b === 0 && 0.9, crash: (i, b) => i === 0 && b === 0 && 0.7 }); all.push(s, { ...chord(0.36), lines: { ...(sung ? { voice: piece(reel, 0, { long: 2 * meter }).slice(0, 2).lasting(2 * meter) } : {}), hush: chord(0.36).lines.hush ?? rest(2 * meter) } }); }

  // ---- To the engine ----
  const muted = new Set(mute), names = Object.keys(players), made = song({
    title: `${band.name}, ${order.name}`, bpm: tempo, key: written(keyUp(0)), meter, seed: `${print}/${seed}`, players, master: { loud: 1.4, top: 1.5 },
    desk: { room: room({ over: 180, ...band.hall }), echo: echo({ ...band.echo, into: { room: -12 } }) },
  }, function* () {
    for (const s of all) {
      const lines = Object.fromEntries(Object.entries(s.lines).filter(([k, l]) => !muted.has(k) && l.events.length)), move = {}, sweep = {};
      for (const k of names) if (lines[k] && s.levels[k]) move[k] = { level: [players[k].level + s.levels[k]] };
      for (const k in s.lids) if (lines[k]) sweep[k] = s.lids[k];
      yield { bars: Math.round(s.beats / s.meter), meter: s.meter, name: s.name.slice(0, 48), heat: s.heat, key: written(s.key), gap: s.gap, pace: s.pace, move, sweep, ...(s.over?.events.length && { over: s.over }), ...lines };
    }
  });
  const percent = (x) => `${Math.round(100 * x)}%`, seatsPlaying = [...new Set(all.flatMap((s) => Object.keys(s.lines).filter((k) => SEATS[k] && s.lines[k].events.length && !muted.has(k))))];
  const notes = [
    `The band: ${band.name}. The order: ${order.name}. It ends: ${end}.`,
    `Heard: ${heard.bpm.toFixed(1)} beats a minute in ${meter} (${percent(heard.sure.beat)} sure), ${heard.key.name} (${percent(heard.sure.key)}), chords ${percent(heard.sure.chords)}, tune ${percent(heard.sure.tune)}${sung ? ", sung" : heard.guess ? ", singer guessed" : ", nobody sings"}.`,
    `Played: ${tempo} a minute, ${double} of its beats to one of the song's, ${up >= 0 ? "+" : ""}${up} semitones, the recording ${faster.toFixed(2)} times as fast; the last scene ${lift} higher.`,
    ...seatsPlaying.map((k) => `${SEATS[k].says}: ${seats[k]}`),
    ...scenes.map((s, i) => `${i + 1}. ${s.name} (${s.part.sureTune.toFixed(2)} sure of the tune${s.part.tune ? "" : ", so the recording has it"}; chords ${s.part.sureChords.toFixed(2)})${between[i] ? `, then: ${between[i]}` : ""}`),
  ];
  return { made, takes, seats, seatsPlaying, band: band.name, order: order.name, tempo, double, up, lift, scenes: scenes.map(({ name, kind, len }) => ({ name, kind, len })), sections: all.map((s) => ({ name: s.name, kind: s.kind, scene: s.scene })), notes };
}
