// Who writes the remix: he has been told what the song is like (hear/ear.js), and writes a program about it, and what is done to that program bar by bar.
// He plans a form for this song and this seed, keeps a sheet with everybody on it (sheet.js), and each thing he does to it is a commit.

import { random } from "../music/random.js";
import { counted } from "../ghost/commits.js";
import { STEPS } from "../hear/ear.js";
import { breaksOf, chopped, ladders, strokesOf } from "./drummer.js";
import { SAYS, TITLES } from "./says.js";
import { Sheet, TONGUES } from "./sheet.js";

const TONICS = ["c", "c#", "d", "eb", "e", "f", "f#", "g", "g#", "a", "bb", "b"], clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mod = (x, n) => ((x % n) + n) % n;
const clock = (at) => { const s = Math.max(0, at); return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`; };
const LIFTS = { 1: "a semitone", 2: "a tone", 3: "a third", 4: "a third", 5: "a fourth" };
/** Kits a break may be recorded on, those that stomp, and those of the quick hats. */
const KITS = ["break", "steel", "wood", "press", "studio", "heavy", "room", "metal", "tight-heavy", "hall", "cellar", "dub"], STOMPS = ["gabber", "machine", "heavy"], TOPS = ["tight", "machine", "dusty", "wide"];
/** How many semitones a song may be faster or slower than it was, before it is no longer itself. */
const FURTHEST = 5.3;
const PLACES = /\b(hook|verse|other|solo|quiet|start|end)\b/;
/** The tempos of four remixes in a row. */
const ZONES = [[164, 174], [184, 194], [174, 184], [194, 205]];

/** A program about a song. `heard` is what `listened` gives; `seed` 1, 2, 3 …: each another. Gives `{ title, commits, facts }`. */
export function author(heard, seed = 1) {
  const own = `${heard.bars}/${heard.bpm.toFixed(1)}/${heard.places.hook.bar}/${heard.key.tonic}`, rand = random(`${own}/${seed}`), n = Math.max(1, Math.round(seed)) - 1;
  /** What this seed has of a list, so that none has what the one before had. */
  const turn = (list, what) => random(`${own}/${what}`).shuffle(list)[n % list.length];

  // ---- What it is made of ----
  const { meter, places, each: known } = heard, half = 2 * meter, sings = heard.somebody > 0.35 && known.filter((b) => b.sung > 0.3).length >= Math.min(4, known.length / 6), minor = heard.key.mode !== "major";
  const hard = known.reduce((s, b) => s + b.busy, 0) / known.length > 0.42 && !sings, tongue = turn(TONGUES, "tongue");
  // How fast: one of its beats is one or two of ours, and what is too far away is left alone.
  const far = (bpm, by) => 12 * Math.log2(bpm / (heard.bpm * by)), ways = [];
  for (let z = 0; z < 4 && !ways.length; z++) {
    const all = random(`${own}/zones`).shuffle([0, 1, 2, 3]), [low, high] = ZONES[all[(n + z) % 4]];
    for (let bpm = low; bpm < high; bpm += 1) for (const by of [1, 2]) if (Math.abs(far(bpm, by)) <= FURTHEST) ways.push([bpm, by, Math.exp(-Math.abs(far(bpm, by)) / 1.6)]);
  }
  if (!ways.length) for (let bpm = 160; bpm <= 206; bpm++) for (const by of [1 / 2, 1, 2]) ways.push([bpm, by, Math.exp(-3 * Math.abs(far(bpm, by)))]);
  let draw = rand() * ways.reduce((s, w) => s + w[2], 0), way = ways[0];
  for (const w of ways) { draw -= w[2]; if (draw <= 0) { way = w; break; } }
  const [bpm, each] = way, semis = far(bpm, each), natural = Math.round(semis);
  // How high: as a record does that is played at another speed, half of that, or not at all.
  let up = clamp(natural * turn([1, 0.5, 1, 0], "up"), semis > 3.5 ? 2 : -3, 4); up = Math.round(sings && up < 0 && rand.chance(0.5) ? 0 : up);
  const barSeconds = (meter * 60) / bpm, inBars = (songBars) => songBars * each;
  const goal = clamp((heard.seconds < 75 ? Math.max(58, heard.seconds * 1.35) : 0.56 * heard.seconds + 36) * rand.between(0.92, 1.08), heard.seconds < 75 ? 55 : 80, 172), total = Math.round(goal / barSeconds);
  const at = (bar) => known[clamp(Math.floor(bar) - 1, 0, known.length - 1)].from;
  /** How strongly a word (or, where nobody sings, a stroke) begins on an eighth of ours after a bar. */
  const strength = (bar, i) => { const h = 2 * (heard.first + (bar - 1) * meter) + i / each; if (Math.abs(h - Math.round(h)) > 0.01) return 0; const k = Math.round(h); return sings ? 0.85 * (heard.words[k] ?? 0) + 0.15 * (heard.hits[k] ?? 0) : (heard.hits[k] ?? 0); };
  /** The strongest eighths of some, the strongest first. */
  const strongest = (bar, from, long) => Array.from({ length: long }, (_, i) => from + i).sort((a, b) => strength(bar, b) - strength(bar, a) || a - b);
  /** The song's chords from a bar on, one for each of so many bars of ours, where a bass can play them. */
  const { tonic } = heard.key, scale = STEPS[heard.key.mode], keyed = (by) => mod(tonic + by, 12);
  const chordsAt = (bar, bars, by) => {
    const all = Array.from({ length: bars }, (_, i) => known[clamp(Math.floor(bar - 1 + i / each), 0, known.length - 1)].chord), low = (d) => 24 + keyed(by) + scale[mod(d - 1, 7)] + 12 * Math.floor((d - 1) / 7);
    const down = all.map((d) => { let x = d - 7; while (low(x) < 28) x += 7; return x; });
    for (const long of [1, 2, 4]) if (long < bars && down.every((x, i) => x === down[i % long])) return down.slice(0, long);
    return down;
  };

  // ---- The sheet ----
  const marks = (it) => clock(at(it.bar)), title = turn(TITLES, "title"), spot = { ...places };
  // (Eight bars of what is quiet have to be there.)
  spot.quiet = { ...places.quiet, bar: clamp(places.quiet.bar, 1, Math.max(1, heard.bars - Math.ceil(8 / each) + 1)) };
  const facts = {
    start: marks(places.start), was: `${Math.round(heard.bpm)}`, key: `${TONICS[tonic]} ${minor ? "minor" : "major"}`, length: clock(heard.seconds), hook: marks(places.hook), quiet: marks(places.quiet), verse: marks(places.verse), other: marks(places.other), end: marks(places.end),
    on: clock(at(places.hook.bar + 4 / each)), ours: `${bpm}`, times: places.hook.times, bars: places.hook.bar, lift: "", chords: "",
  };
  const S = new Sheet({
    title: title(facts), tongue,
    head: {
      bpm: `${bpm}  // it came in at ${Math.round(heard.bpm)}`, key: null, meter: meter === 4 ? null : String(meter), each: each === 1 ? null : each === 2 ? "2  // our beats to one of the song's" : "1/2  // our beats to one of the song's", heat: "1",
      hall: `room({ seconds: ${rand.pick("1.8", "2.4", "3.2", "4.4")}, dark: ${rand.pick("0.35", "0.5", "0.6")} })`, delay: `echo({ beats: ${rand.pick("3/4", "3/4", "1/2", "3/2")}, again: ${rand.pick("0.35", "0.45", "0.55")} })`,
    },
    places: Object.fromEntries([["hook", spot.hook], ["verse", spot.verse], ["other", spot.other], ["solo", spot.solo], ["quiet", spot.quiet], ["start", spot.start], ["end", spot.end]].map(([name, it]) => [name, [it.bar, marks(it)]])),
  });
  const commits = [];
  let bar = 0, base = 0, fresh = true, higher = 0;
  const heat = (x) => { S.head.heat = String(x); }, tune = (by) => { higher = by; S.head.key = `"${TONICS[keyed(up + by)]} ${heard.key.mode}"`; };
  tune(0);
  const unsaid = new Map();
  const say = (what) => { if (!unsaid.has(what) || !unsaid.get(what).length) unsaid.set(what, rand.shuffle(SAYS[what])); return unsaid.get(what).pop()({ ...facts, chords: S.way?.map((d) => mod(d - 1, 7) + 1).slice(0, 4).join(", ") ?? "" }); };
  /** What stands on the sheet now is what sounds for so many bars. `drop`: thrown in at once; `anew`: everybody from his first bar. */
  const commit = (bars, what, { drop = false, anew = false, hush = 0 } = {}) => {
    S.hush = hush; const text = S.text(); S.hush = 0;
    if (drop || anew) base = bar;
    bar += bars;
    const last = commits.at(-1);
    if (last && last.text === text && !drop && !anew) { last.bars += bars; return; }
    commits.push({ bars, why: say(what), drop, anew, text });
    fresh = false;
  };
  const left = () => total - bar;

  // ---- Who is on it ----
  const names = { voice: turn(["mouth", "words", "throat", "somebody", "her", "tongue", "you"], "voice"), bit: turn(["shard", "piece", "tune", "corner", "splinter", "wire"], "bit"), bed: turn(["bed", "carpet", "weather", "floorboards", "wallpaper", "behind"], "bed"), all: turn(["song", "record", "original", "them"], "all"), amen: turn(["amen", "drummer", "kit", "hands", "bones", "crate"], "amen"), low: turn(["low", "dirt", "belly", "engine", "drains", "gravity"], "low") };
  const lead = sings ? "voice" : "bit";
  const strip = (is) => { const all = Object.entries(is).filter(([, x]) => x !== null && x !== undefined && x !== 0); return all.length ? `{ ${all.map(([k, x]) => `${k}: ${x}`).join(", ")} }` : ""; };
  const taped = (part, is) => { const how = strip(is); return how ? `tape("${part}", ${how})` : `tape("${part}")`; };
  /** What was said of each deck, so that it can be lifted with the others. */
  const decks = new Map();
  const deck = (id, part, plays, is = {}) => { decks.set(id, { part, is }); const v = S.voices.get(id); S.put(id, { name: names[id], make: taped(part, { up: up + higher, ...is }), calls: [["play", ...plays], ...(v?.calls.filter(([h]) => h !== "play" && h !== "filter" && h !== "level") ?? [])], on: true }); };
  const lifted = (by) => { tune(by); for (const [id, { part, is }] of decks) if (S.voices.has(id)) S.voices.get(id).make = taped(part, { up: up + by, ...is }); };
  /** The tape's leading part: who sings, or the band's own tune, thinned. */
  const leads = (plays, is = {}) => { const name = PLACES.exec(plays.join(" "))?.[0], voiced = sings && (S.has("bed") || !name || sungAt(name)); deck(lead, voiced ? "voice" : "groove", plays, voiced ? is : { cut: 180, ...is }); };
  /** Whether anybody sings at a place: if not, and nobody else plays, the band has to say it. */
  const sungAt = (name) => { const from = Math.floor(S.places[name][0]) - 1, some = known.slice(from, from + Math.ceil(4 / each)); return some.reduce((s, b) => s + b.sung, 0) / some.length > 0.25; };

  // ---- Lines of tape ----
  const plus = (name, i) => (i ? `${name} + ${i}` : name);
  /** A place as it goes, for so many bars. */
  const whole = (name, bars, from = 0) => { let there = there_(name); if (from + 2 > there) from = 0; there -= from; if (there >= bars) return [`run(${plus(name, from * half)}, ${bars * half})`]; let one = bars; while (one > 1 && one > there) one >>= 1; return Array(bars / one).fill(`run(${plus(name, from * half)}, ${one * half})`); };
  /** How many bars of ours there are from a place to the end of the song. (A jingle is over sooner than one thinks, and goes round.) */
  const there_ = (name) => Math.max(1, Math.floor((heard.bars - S.places[name][0] + 1) * each));
  /**
   * A place cut up as somebody would who has listened to where its words begin: two bars at a time, each pair in its own way.
   * `ways`: `ends` stammers at its end, `begins` at its beginning, `picks` goes from word to word, `zooms`, `answers` only every other bar, `turns` the second bar round, `trails` one word behind itself.
   */
  const cutUp = (name, bars, ways, from = 0) => {
    const { cut, back, stairs, down } = tongue, start = S.places[name][0], out = [];
    for (let b = 0, k = 0; b < bars; b += 2, k++) {
      const long = Math.min(2, bars - b) * half, o = (from + b + 2 <= there_(name) ? from + b : b % Math.max(2, there_(name) & ~1)) * half, here = plus(name, o), way = ways[k % ways.length], all = strongest(start, o, long).map((i) => i - o), first = all.filter((i) => i < half)[0] ?? 0, late = all.filter((i) => i >= long - half)[0] ?? long - half, tail = Math.min(4, half - 2);
      if (way === "ends") { const w = all.find((i) => i >= long - tail) ?? long - tail, n = rand.pick([[2, 3, 4, 8], [3, 3, 6, 6], [4, 4, 4, 8], [1, 2, 4, 6]]).slice(4 - tail); out.push(`run(${here}, ${long - tail})`, `from(${here}, [${n.map((t) => (t === 1 ? w : `${cut}(${w}${t === 4 ? "" : `, ${t}`})`)).join(", ")}])`); }
      else if (way === "begins") { const w = first < half - 2 ? first : 0, n = rand.pick([2, 3, 4]); out.push(`from(${here}, [${[...Array(n - 1).fill(w), `${cut}(${w}, ${rand.pick(2, 3)})`].join(", ")}])`, `run(${plus(name, o + n)}, ${long - n})`); }
      else if (way === "zooms") { const z = half; out.push(`run(${here}, ${long - z})`, `zoom(${plus(name, o + late)}, { long: ${z}${rand.chance(0.6) ? ", up: 12" : ""} })`); }
      else if (way === "answers") { out.push(`run(${here}, ${half})`); if (long > half) out.push(rand.chance(0.5) ? `nothing(${long - half})` : `from(${plus(name, o + first)}, [${cut}(0), ...nothing(${long - half - 1})])`); }
      else if (way === "turns") { if (long > half) out.push(`run(${here}, ${half})`, `${back}(${here}, ${half - 2})`, `${stairs}(${plus(name, o + first)})`); else out.push(`${back}(${here}, ${half})`); }
      else if (way === "brakes") out.push(`run(${here}, ${long - tail})`, `brake(${plus(name, o + long - tail)}, ${tail})`);
      else if (way === "falls") { const w = all.find((i) => i >= long - tail) ?? long - tail; out.push(`run(${here}, ${long - tail})`, `[${rand.pick("0, -2, -5, -12", "0, -3, -7, -12", "12, 7, 3, 0", "0, 5, 7, 12").split(", ").slice(4 - tail).join(", ")}]\n${" ".repeat(6)}.map(n => slice(${plus(name, o + w)}, { up: n }))`); }
      else if (way === "swarms") { out.push(`run(${here}, ${long - tail})`, `slice(${plus(name, o + (all.find((i) => i >= long - half) ?? 0))},\n      { times: ${rand.pick(12, 16, 24)}, climb: ${rand.pick(7, 12, 19, -12)}, long: ${tail} })`); }
      else if (way === "trails") { const s = rand.pick(3, 3, 5); out.push(`run(${here}, ${long - half})`, `stagger(${plus(name, o + late)}, { steps: ${s}, long: ${half} })`); }
      else {
        // From word to word: mostly as they come, but what is strong is said again, and what follows it waits.
        for (let q = 0; q < long; q += half) {
          const strong = strongest(start, o + q, half).map((i) => i - o - q).slice(0, 3), row = [];
          let last = strong[0], stays = 0;
          for (let i = 0; i < half; i++) {
            if (strong.includes(i)) { last = i; stays = rand.pick(0, 1, 1, 2); }
            const x = stays-- > 0 || rand.chance(0.22) ? last : i, y = rand();
            row.push(y < 0.13 ? `${cut}(${x})` : y < 0.2 ? `${cut}(${x}, ${rand.pick(3, 6, 8)})` : y < 0.28 ? `${back}(${x})` : y < 0.33 ? `${down}(${x})` : y < 0.38 && i > 2 ? "null" : String(x));
          }
          out.push(`from(${plus(name, o + q)}, [${row.join(", ")}])`);
        }
      }
    }
    return out;
  };
  /** Ways of cutting, in an order of this remix's own; each asked for once before any comes again. */
  const hands = rand.shuffle(["ends", "picks", "begins", "zooms", "turns", "trails", "picks", "answers", "brakes", "falls", "swarms"]);
  let hand = 0;
  const nextWays = (many) => Array.from({ length: many }, () => hands[hand++ % hands.length]);

  // ---- Drums ----
  const beats = random(`${own}/beats`).shuffle(breaksOf(meter)), beat = beats[n % beats.length], beat2 = beats[(n + 3) % beats.length], kitOrder = random(`${own}/kits`).shuffle(KITS), kits = [kitOrder[(2 * n) % KITS.length], kitOrder[(2 * n + 1) % KITS.length], kitOrder[(2 * n + 5) % KITS.length]];
  let taped_ = beat, kitNow = 0;
  const recorded = rand.pick(126, 132, 138, 144, 150);
  const drummer = (rows, { of = taped_, kit = kits[kitNow % kits.length] } = {}) => { taped_ = of; const v = S.voices.get("amen"); S.put("amen", { name: names.amen, make: `drums("${kit}")`, calls: [...strokesOf(of), ["record", String(recorded)], ["play", ...rows], ...(v?.calls.filter(([h]) => h === "filter") ?? [])], on: true }); };
  const deal = (wild, bars = 2) => chopped(rand, taped_, { meter, bars, wild, say: tongue });
  const stompKit = turn(STOMPS, "stomp"), stomps = meter === 3 ? [["kick", "n => n % 4 === 0"], ["kick", "[0, 6]"], ["kick", "[0, 8, 10]"]] : [["kick", "n => n % 4 === 0"], ["kick", "[0, 6, 10]"], ["kick", "n => n % 4 === 0 || n === 14"], ["kick", "[0, 3, 6, 10, 13]"], ["kick", "(n, bar) => n % 8 === 0 || bar % 2 && n > 11"]];
  const stomp = (k = rand.int(0, stomps.length - 1)) => S.put("stomp", { name: "foot", make: `drums("${stompKit}")`, calls: [stomps[k]] });
  const topKit = turn(TOPS, "tops"), last = 4 * meter - 1;
  const ticks = () => rand.pick([`(n, b) => b % 2 && n > ${last - 4} ? roll(${rand.pick(3, 4, 6)}) : n % 2 < 1`, `n => n === ${last - 1} ? roll(${rand.pick(4, 6, 8)}) : n % 4 !== 1 && 0.5`, `(n, bar) => (n * 5 + bar) % 8 < 3 && roll(${rand.pick(1, 2)}, 0.6)`, `n => n % 2 === 1 || n % ${2 * meter} === 0`]);
  const tops = () => S.put("tops", { name: "hats", make: `drums("${topKit}")`, calls: [["hat", ticks()], ...(rand.chance(0.4) ? [["rim", `n => n % ${rand.pick(5, 7)} === 3`]] : [])] });

  // ---- Basses ----
  const basses = [
    ["reese", () => `reese({ open: ${rand.pick(320, 420, 560, 700)}, drive: ${rand.pick(2.4, 3, 3.6)} })`], ["sub808", () => `sub808({ drive: ${rand.pick(2, 2.6, 3.2)}, ring: ${rand.pick(1.4, 2, 2.6)} })`],
    ["reese", () => `reese({ detune: 0.012, open: ${rand.pick(500, 800)}, sub: 0.8 })`], ["acid", () => `acid({ octave: 1, open: ${rand.pick(240, 340)}, res: 0.7, drive: 3.4 })`], ["sub808", () => `sub808({ drive: 3.6, grit: 1.4, ring: 1.2 })`],
  ], [bassKind, bassMake] = turn(basses, "bass"), bassName = turn(["dig", "walk", "lean", "sag", "tread", "step"], "bassline");
  const lines = {
    leans: (a) => meter === 3 ? `[[root, 2], [root + ${a}, 1, slide]]` : `[[root, 3], [root + ${a}, 1, slide]]`,
    threes: (a) => meter === 3 ? `[[hard(root), 3/2], [root + ${a}, 3/2]]` : `[[hard(root), 3/2], [root, 3/2], [root + ${a}, 1]]`,
    trap: (a) => meter === 3 ? `[[root, 5/2, hard], [root + ${a}, 1/2, slide]]` : `[[root, 5/2, hard], [root, 1, hard],\n   [root + ${a}, 1/2, slide]]`,
    runs: (a) => `[${(meter === 3 ? ["root", "root + 7", "root", `root + ${a}`, "root", "root + 7"] : rand.pick([["root", "root + 7", "root", `root + ${a}`, "root + 2", "root", "root + 7", `root + ${a}`], ["root", "root", "root + 7", "root", `root + ${a}`, "root", "root + 7", "root + 2"], ["root", "root + 7", "root + 7", "root", "root", `root + ${a}`, "root + 2", "root"]])).join(", ")}]\n    .map(n => [n, 1/2])`,
    off: () => `[1, 2, ${meter === 3 ? "3" : "3, 4"}].flatMap(() =>\n    [[rest, 1/2], [root, 1/2]])`,
    long: () => `[[root, ${meter}, hard]]`,
  };
  let lineNow = "", bassPlace = null;
  /** The bass under a place: on the song's own chords there. */
  const bass = (name, bars, kind = lineNow || "leans", from = 0) => {
    lineNow = kind; bassPlace = [name, bars, from];
    S.way = chordsAt(S.places[name][0] + (from + 2 > there_(name) ? 0 : from) / each, bars, up + higher);
    const v = S.voices.get("low"), rows = lines[kind](rand.pick(4, 4, 7, 2)).split("\n"), body = rows[0].length + 2 > 50 ? rows[0].replace(/(.{24,44}?), /, "$1,\n   ") : rows[0];
    S.put("low", { name: names.low, make: v?.make ?? bassMake(), defs: [`const ${bassName} = root =>\n  ${[body, ...rows.slice(1)].join("\n")}`], calls: [["play", `way.flatMap(root => ${bassName}(root))`]], on: true });
  };
  const rebass = () => { if (bassPlace && S.voices.has("low")) S.way = chordsAt(S.places[bassPlace[0]][0] + bassPlace[2] / each, bassPlace[1], up + higher); };

  // ---- Somebody with an instrument ----
  const colours = [
    ["haze", "draught", () => `haze("${minor ? rand.pick("dark", "strings", "glass") : rand.pick("strings", "glass", "warm")}")`, "chords"], ["musicbox", "toy", () => "musicbox({ octave: 5 })", "arp"], ["choir", "loft", () => "choir({ octave: 3, singers: 2 })", "chords"], ["stab", "alarm", () => `stab("${rand.pick("hoover", "organ", "brass")}", { octave: 3 })`, "stabs"],
    ["bell", "window", () => `bell("${rand.pick("dark", "glass")}", { octave: 5 })`, "arp"], ["organ", "chapel", () => "organ(\"principal\", { octave: 3 })", "chords"], ["harp", "wires", () => "harp({ octave: 4 })", "arp"], ["koto", "wires", () => "koto({ octave: 4 })", "arp"], ["piano", "upstairs", () => "piano({ octave: 4 })", "arp"],
  ], [, colourName, colourMake, colourPlays] = turn(hard ? colours.filter(([k]) => ["haze", "choir", "organ", "harp", "bell"].includes(k)) : colours, "colour");
  const colour = () => {
    const defs = [], long = String(meter), steps = meter === 3 ? rand.pick("0, 2, 4, 7, 4, 2", "7, 4, 2, 4, 2, 0") : rand.pick("0, 2, 4, 7, 9, 7, 4, 2", "0, 4, 7, 4, 2, 4, 7, 9", "7, 4, 2, 0, 2, 4, 7, 4");
    let plays = `way.map(root => chord(root, ${long}))`;
    if (colourPlays === "arp") { defs.push(`const spell = root =>\n  [${steps}]\n    .map(n => [root + n, 1/2])`); plays = "way.flatMap(root => spell(root))"; }
    if (colourPlays === "stabs") { defs.push(`const jab = root =>\n  [[rest, 1/2], [root, 1/2], [rest, ${meter === 3 ? "1" : "3/2"}],\n   [root, 1/2], [rest, ${meter === 3 ? "1/2" : "1"}]]`); plays = "way.flatMap(root => jab(root))"; }
    S.put("colour", { name: colourName, make: colourMake(), defs, calls: [["play", plays]], on: true });
  };

  // ---- What he does while it goes ----
  const did = [];
  /** Which bars of a place are on all machines just now: who sings, what is under him and the bass have to be at the same ones. */
  let stands = { from: 0, bars: 4, begun: 0 };
  const here = () => stands.from + ((bar - stands.begun) % stands.bars);
  /** Everybody to four bars of it. */
  const together = (name, from) => { stands = { from, bars: 4, begun: bar }; if (S.has("bed")) deck("bed", "bed", whole(name, 4, from), decks.get("bed")?.is); if (S.has("low")) bass(name, 4, lineNow, from); };
  /** How many bars of a place have been heard already. */
  const gone = {};
  /** Somewhere to be, and how: who drops with what. `n4`: how many times four bars. */
  const kindsOfDrop = rand.shuffle(hard ? ["blast", "whole", "stomp", "scissors", "answer", "whole"] : ["whole", "scissors", "stomp", "trap", "answer", "whole"]);
  let drops = 0;
  const changes = {
    rechop: () => { drummer(deal(clamp(1 + did.length % 3, 1, 3), rand.pick(2, 4))); return "rechop"; },
    restyle: (name) => { const o = here(); together(name, o); leads(cutUp(name, 4, nextWays(2), o)); return "restyle"; },
    goesOn: (name) => { const on = gone[name] ?? 4; stands = { from: on, bars: 4, begun: bar }; gone[name] = on + 4; facts.on = clock(at(S.places[name][0] + on / each)); if (sings) deck("voice", "voice", rand.chance(0.5) ? whole(name, 4, on) : cutUp(name, 4, nextWays(2), on), {}); if (S.has("bed")) deck("bed", "bed", whole(name, 4, on), decks.get("bed")?.is); if (!sings) leads(whole(name, 4, on)); if (S.has("low")) bass(name, 4, lineNow, on); return name === "hook" ? "goesOn" : "restyle"; },
    bass: (name) => { const to = rand.pick(["runs", "off", "threes", "trap"].filter((k) => k !== lineNow)); bass(name, stands.bars, to, stands.from); return to === "runs" ? "bassRuns" : "bassWalks"; },
    tops: () => { tops(); return "tops"; },
    stomp: () => { stomp(); return "stomps"; },
    kit: () => { kitNow++; drummer(deal(2, 2), { of: beat2 }); return "kit"; },
    colour: () => { colour(); return "colour"; },
    half: () => { const { half: h } = tongue, e = Array.from({ length: half / 2 }, (_, i) => i); drummer([`[${e.join(", ")}].map(n => ${h}(n))`, `[${e.map((i) => i + half / 2).join(", ")}].map(n => ${h}(n))`]); S.off("tops", "stomp"); return "half"; },
    rust: () => { const { rust } = tongue, rows = deal(2, 2); drummer([`[${Array.from({ length: half / 2 }, (_, i) => `${rust}(${2 * i})`).join(", ")}]`, ...rows.slice(0, 1)]); return "rust"; },
    drill: () => { drummer([...deal(3, 2), ...deal(3, 2)]); return "drill"; },
    breath: () => { const { cut, back } = tongue, rows = deal(2, 3), s = snareOf(); drummer([...rows, `[0, ...nothing(${half - 3}), ${back}(${s}), ${cut}(${s}, 8)]`]); return "breath"; },
    fewer: () => { S.off(...rand.pick([["tops", "colour"], ["stomp", "tops"], ["bed"]])); return "fewer"; },
    keyUp: () => { const by = higher ? 0 : rand.pick(2, 3, 2, 1); facts.lift = LIFTS[by] ?? ""; lifted(by); rebass(); return by ? "keyUp" : "keyDown"; },
  };
  /** The next thing to do of those that can be done now: what was done longest ago, or never. */
  const change = (name, not = []) => {
    const can = { tops: !S.has("tops"), stomp: !S.has("stomp"), colour: !S.has("colour"), fewer: ["tops", "colour", "stomp", "bed"].filter((x) => S.has(x)).length > 2, bass: S.has("low"), half: S.has("amen"), rust: S.has("amen"), drill: S.has("amen"), breath: S.has("amen"), kit: S.has("amen"), rechop: S.has("amen"), goesOn: (gone[name] ?? 4) + 4 <= there_(name), keyUp: did.length > 5 && !did.includes("keyUp") };
    const age = (x) => { const k = did.lastIndexOf(x); return k < 0 ? 99 : did.length - k; }, all = Object.keys(changes).filter((x) => can[x] !== false && !not.includes(x) && age(x) > 2);
    const sorted_ = rand.shuffle(all).sort((a, b) => Math.min(8, age(b)) - Math.min(8, age(a))), pick = sorted_[rand.int(0, Math.min(2, sorted_.length - 1))] ?? "rechop";
    did.push(pick);
    // (With what is done there is often something small beside it: a hand is never idle.)
    const what = changes[pick](name);
    if (rand.chance(0.45) && !["rechop", "kit", "half", "drill", "rust", "breath"].includes(pick) && S.has("amen")) drummer(deal(rand.pick(1, 2, 2, 3), 2));
    return what;
  };

  const drop = (name, n4, { again = false, says = null } = {}) => {
    const kind = again ? rand.pick("whole", "whole", "stomp") : kindsOfDrop[drops % kindsOfDrop.length], cuts = kind === "scissors" || kind === "answer" || (kind === "stomp" && rand.chance(0.5)), span = cuts ? 4 : Math.min(8, 4 * n4), wild = clamp(1 + drops, 1, 3);
    drops++;
    heat(1);
    gone[name] = span; stands = { from: 0, bars: span, begun: bar };
    // (Who is not in it is not on the sheet: he is written anew when he comes back.)
    S.gone(...S.voices.keys());
    const bed = () => { if (sings) deck("bed", "bed", whole(name, span)); };
    let what = kind;
    if (kind === "whole") { bed(); leads(whole(name, span)); drummer(deal(wild, 2)); bass(name, Math.min(span, 8), "leans"); if (again) { stomp(); if (rand.chance(0.6)) tops(); } }
    else if (kind === "scissors") { bed(); leads(cutUp(name, 4, nextWays(2))); drummer(deal(Math.max(2, wild), 4)); bass(name, span, rand.pick("threes", "off", "leans")); }
    else if (kind === "stomp") { bed(); leads(cuts ? cutUp(name, 4, nextWays(2)) : whole(name, span)); drummer(deal(wild, 2)); stomp(0); bass(name, span, "off"); }
    else if (kind === "trap") {
      bed(); leads(whole(name, span)); heat("0.92");
      const t = meter === 3 ? [["kick", "[0, 10, 12, 15]"], ["clap", "[8, 20]"]] : [["kick", rand.pick("[0, 10, 16, 22]", "[0, 6, 19, 26]", "[0, 11, 14, 22]")], ["clap", "[8, 24]"], ["snare", "[8, 24]"]];
      S.put("slow", { name: "trunk", make: `drums("${rand.pick("tight", "dusty")}")`, calls: [...t, ["hat", ticks()]], on: true }); bass(name, span, "trap");
    } else if (kind === "blast") {
      if (sings) { bed(); leads(whole(name, span)); } else leads(whole(name, span), { cut: 120 });
      S.put("blast", { name: "corpse", make: "drums(\"blast\")", calls: [["kick", "n => n % 2 === 0"], ["snare", "n => n % 2 === 1 && 0.7"], ["ride", "n => n % 4 === 0"], ["crash", "[0]"]], on: true }); bass(name, span, "long");
    } else { bed(); if (sings) S.turn("bed", "level", "-9"); leads(cutUp(name, 4, ["answers"])); drummer(answers()); bass(name, span, "leans"); }
    const at_ = S.places[name][0];
    commit(4, says ?? (again ? "again" : drops === 1 ? what : name === "hook" ? what : name === "other" && at_ !== S.places.hook[0] ? "other" : name === "verse" && at_ !== S.places.hook[0] ? "verse" : what), { drop: true });
    for (let k = 1; k < n4; k++) {
      // What was told not to be there comes in after four bars.
      if (kind === "trap" && k === 1) { S.off("slow"); drummer(deal(2, 2)); heat(1); commit(4, "joins"); continue; }
      if (kind === "blast" && k === 1) { S.off("blast"); drummer(deal(wild, 2)); commit(4, "rechop"); continue; }
      if (kind === "answer" && k === 1) { S.turn("bed", "level"); leads(whole(name, 4)); drummer(deal(2, 2)); commit(4, "restyle"); continue; }
      // (A long one has a window in it: everybody out for two bars, and up the stairs again.)
      if (n4 >= 5 && k === n4 >> 1) {
        const were = ["stomp", "tops", "low", "colour", "bed"].filter((x) => S.has(x));
        S.off("amen", ...were.filter((x) => x !== "bed")); heat("0.6"); commit(2, "window");
        drummer([ladders(rand, taped_, { meter, say: tongue }), ladders(rand, taped_, { meter, say: tongue })]); commit(2, "ladder"); S.on(...were); heat(1); drummer(deal(3, 2)); continue;
      }
      commit(4, change(name, span === 8 && k === 1 ? ["goesOn"] : []), k % 2 === 0 ? { anew: true } : {});
    }
  };
  /** A bar in which the drummer says nothing, and one in which only he does. */
  const answers = () => { const { cut, back } = tongue, [row] = deal(3, 1), snares = [...new Set(taped_.snare.filter((x) => x % 2 === 0).map((x) => x / 2))]; return [`[0, ...nothing(${half - 2}), ${cut}(${snares[0]})]`, row, `[0, ...nothing(${half - 3}), ${back}(${snares[0]}), ${cut}(${snares[0]})]`, `[${Array.from({ length: half }, (_, i) => `${cut}(${snares[i % snares.length]}, ${[3, 4, 6, 8][(i + 1) % 4]})`).join(", ")}]`]; };

  // ---- What leads to a drop: never twice the same ----
  const leadsTo = rand.shuffle(["ladder", "brake", "zoom", "word", "suck", "count", "ladder", "none"]);
  let led = 0;
  const lead_ = (name, not = []) => {
    let how = leadsTo[led++ % leadsTo.length];
    while (not.includes(how)) how = leadsTo[led++ % leadsTo.length];
    const start = S.places[name][0], word = strongest(start, 0, half)[0] ?? 0, spotOf = plus(name, word), { cut } = tongue, only = sings ? "word" : "bit";
    S.off("low", "stomp", "tops", "colour", "slow", "blast");
    if (how === "ladder") {
      drummer([meter === 3 ? `[0, 1, 0, 1, ${cut}(${snareOf()}), ${cut}(${snareOf()})]` : `[0, 1, 0, 1, 0, 1, ${cut}(${snareOf()}), ${cut}(${snareOf()})]`]); S.turn("amen", "filter", "t => 0.3 + t / 2"); heat("0.6");
      leads([`from(${spotOf}, [0, null, 0, null, 0, null${meter === 3 ? "" : ", 0, null"}])`]); S.off("bed", "all");
      commit(2, "ladder", { anew: true });
      drummer([ladders(rand, taped_, { meter, say: tongue })]); S.turn("amen", "filter", "t => 0.6 + t / 3"); S.off(lead);
      commit(1, "ladder2");
      S.off("amen"); leads([`run(${plus(name, 0)}, ${half})`]); commit(1, "hush", { anew: true, hush: rand.pick(2, meter - 1) });
    } else if (how === "brake") {
      S.only(); S.gone("all"); deck("all", "all", [`run(${name}, ${half})`, `brake(${plus(name, half)}, ${half})`], {}); heat("0.7");
      commit(2, "brake", { anew: true, hush: "1/2" });
    } else if (how === "zoom") {
      S.only(); leads([`zoom(${spotOf}, { long: ${2 * half}, first: 4, up: ${rand.pick(7, 12, 12)} })`]); S.turn(lead, "filter", "t => 0.45 + t / 2"); heat("0.62");
      commit(2, "zoom", { anew: true, hush: "1/2" });
    } else if (how === "word") {
      S.only(); leads([`from(${spotOf}, [0, ...nothing(${half - 1})])`, `from(${spotOf}, [0, 0, ...nothing(${half - 2})])`], { room: -8, echo: -5 }); heat("0.5");
      commit(2, only, { anew: true, hush: 1 });
    } else if (how === "suck") {
      S.only(); S.gone("all"); deck("all", "all", [`${tongue.back}(${name}, ${2 * half})`], {}); S.turn("all", "filter", "t => 0.2 + 0.8 * t * t"); heat("0.6");
      commit(2, "suck", { anew: true });
      S.off("all"); leads([`from(${spotOf}, [${cut}(0, 2), ...nothing(${half - 1})])`]); commit(1, "hush", { anew: true, hush: 2 });
    } else if (how === "count") {
      S.only(); S.put("count", { name: "knock", make: `drums("${rand.pick("wood", "room", "hall")}")`, calls: [["snare", "n => n % 4 === 0"]], on: true }); leads(whole(name, 2)); S.turn(lead, "level", "-7"); heat("0.55");
      commit(2, "count", { anew: true });
      S.turn("count", "snare", meter === 3 ? "n => n < 6 ? n % 2 === 0 : n < 10 && roll(3)" : "n => n < 8 ? n % 2 === 0 : n < 14 && roll(3)"); S.off(lead); commit(1, "ladder2", { hush: "1/2" });
      S.gone("count");
    }
  };
  function snareOf() { return taped_.snare.filter((x) => x % 2 === 0)[0] / 2; }

  // ---- Where it is quiet: each its own ----
  const calm = rand.shuffle(["quiet", sings ? "alone" : "slow", "slow", "worn", "beside"].filter((x, i, all) => all.indexOf(x) === i));
  let calms = 0;
  const quiet = (bars, not = []) => {
    let how = calm[calms++ % calm.length];
    while (not.includes(how)) how = calm[calms++ % calm.length];
    S.only(); S.gone("all", "slow", "blast", "tops", "stomp"); heat(rand.pick("0.4", "0.45"));
    for (const v of S.voices.values()) v.calls = v.calls.filter(([h]) => h !== "filter" && h !== "level");
    if (how === "quiet") { deck("all", "all", whole("quiet", bars)); commit(bars, "quiet", { anew: true }); }
    else if (how === "alone") { leads(whole(places.verse.bar !== places.hook.bar && sungAt("verse") && rand.chance(0.5) ? "verse" : "hook", bars), { room: -9, echo: -13 }); commit(bars, "alone", { anew: true }); }
    else if (how === "slow") { deck("all", sings ? "all" : "groove", [`slice(${rand.chance(0.5) ? "hook" : "quiet"}, { slow: 2, long: ${bars * half} })`], { room: -14 }); S.turn("all", "filter", "t => 0.55 + 0.3 * t"); commit(bars, "slow", { anew: true }); }
    else if (how === "worn") { deck("all", "all", whole(rand.chance(0.5) ? "hook" : "start", bars), { worn: 0.9, cut: 260 }); commit(bars, "worn", { anew: true }); }
    else { S.way = chordsAt(places.quiet.bar, Math.min(8, bars), up + higher); colour(); deck("bed", sings ? "bed" : "groove", whole("quiet", bars), { room: -12 }); S.turn("bed", "level", "-10"); bassPlace = null; commit(bars, "beside", { anew: true }); S.off("colour"); }
    return how;
  };
  /** The drummer comes back into where it is quiet, from behind a door. */
  const returns = (bars) => { drummer(deal(0)); S.turn("amen", "filter", "t => 0.2 + t / 4"); S.turn("amen", "level", "-9"); commit(bars, "returns"); S.turn("amen", "level"); S.turn("amen", "filter"); };

  // ---- How it begins ----
  const begins = {
    asItIs() { deck("all", "all", whole("start", 4 * each >= 8 ? 8 : 4)); heat("0.45"); S.turn("all", "filter", "t => 0.5 + t / 2"); commit(4, "asItIs", { anew: true }); drummer(deal(0)); S.turn("amen", "filter", "0.4"); heat("0.55"); commit(4, "nextDoor"); },
    oneWord() {
      const start = S.places.hook[0], w = plus("hook", strongest(start, 0, half)[0]); heat("0.45");
      leads([`from(${w}, [0, ...nothing(${half - 1})])`, `from(${w}, [0, null, 0, ...nothing(${half - 3})])`], { room: -10, echo: -10 }); commit(4, sings ? "oneWord" : "oneBit", { anew: true });
      leads([`from(${w}, [0, null, 0, null, 0, ${tongue.cut}(0)])`.replace("0)])", meter === 3 ? "0)])" : "0), 0, null])"), `from(${w}, [${meter === 3 ? "0, 0, 1, 2, 3, 4" : "0, 0, 1, 2, 3, 4, 5, 6"}])`], { room: -10, echo: -10 }); drummer(deal(0)); S.turn("amen", "filter", "t => 0.25 + t / 3"); heat("0.55"); commit(4, "more");
    },
    cold() { /* (He is in it already.) */ },
    backwards() { heat("0.45"); deck("all", "all", [`${tongue.back}(start, ${4 * half})`], { room: -12 }); S.turn("all", "filter", "t => 0.35 + t / 2"); commit(4, "backwards", { anew: true }); deck("all", "all", whole("start", 4)); drummer(deal(0)); S.turn("amen", "filter", "0.45"); heat("0.6"); commit(4, "joins"); },
    spin() { heat("0.5"); deck("all", "all", [`spin(start, ${half})`, `run(${plus("start", half)}, ${3 * half})`]); commit(4, "spin", { anew: true }); bass("start", 4, "long"); S.turn("low", "level", "-12"); drummer(deal(0)); S.turn("amen", "filter", "0.5"); heat("0.62"); commit(4, "nextDoor"); S.turn("low", "level"); },
    radio() { heat("0.42"); deck("all", "all", whole("hook", 8), { worn: 0.95, cut: 420 }); commit(4, "radio", { anew: true }); drummer(deal(1, 2)); S.turn("amen", "filter", "t => 0.2 + t / 3"); heat("0.55"); commit(4, "returns"); },
  };
  // ---- How it ends ----
  const ends = {
    strip() { S.off("stomp", "tops", "low", "colour"); heat("0.6"); drummer(deal(0)); commit(4, "strip"); S.off("amen", lead); const stays = S.voices.has("bed") ? "bed" : lead; S.on(stays); heat("0.4"); S.turn(stays, "filter", "t => 0.9 - 0.6 * t"); commit(4, "home"); },
    home() { S.only(); S.gone("all"); heat("0.42"); deck("all", "all", whole("end", 4)); S.turn("all", "filter", "t => 1 - 0.5 * t"); commit(4, "home", { anew: true }); },
    midword() { const w = plus("hook", strongest(S.places.hook[0], 0, half)[0]); leads([`from(${w}, [0, 0, ${tongue.cut}(0), ${tongue.cut}(0, 8)])`, `nothing(${half - 4})`]); S.off("low", "bed", "stomp", "tops", "colour", "amen", "slow", "blast"); commit(1, "midword", { anew: true, hush: 1 }); },
    brakeEnd() { S.only(); S.gone("all"); heat("0.6"); deck("all", "all", [`run(hook, ${2 * half})`, `brake(${plus("hook", 2 * half)}, ${2 * half})`]); commit(4, "brakeEnd", { anew: true }); },
  };
  const intro = turn(["asItIs", "oneWord", "radio", "spin", "backwards", "asItIs"], "intro"), outro = turn(["home", "strip", "midword", "brakeEnd"], "outro");
  const p2 = places.verse.bar !== places.hook.bar ? "verse" : "other", p3 = places.other.bar !== places.hook.bar && places.other.bar !== places.verse.bar ? "other" : "solo";

  // ---- The whole of it ----
  /** A long song has more to say: other places of it, each with air before it, until only the last is left. */
  const more = (...names) => { for (let k = 0; left() * barSeconds > 64 && k < 2 && commits.length < 17; k++) { const name = names[k % names.length]; quiet(rand.pick(4, 4, 8)); lead_(name, k ? ["none"] : []); drop(name, left() > 60 ? 3 : 2); } };
  const forms = {
    /** Up to the door, through it, a long look back, and all of it again. */
    door() { begins[intro](); lead_("hook"); drop("hook", 3); if (left() > 46) { quiet(8); lead_(p2, ["none"]); drop(p2, 3); } more(p3, p2); quiet(4); if (left() > 24) returns(4); lead_("hook"); drop("hook", last4(), { again: true }); ends[outro](); },
    /** In the middle of it from the first beat; the quiet is what one waits for. */
    cold() { drop("hook", 3, { says: "cold" }); quiet(8); if (left() > 40) returns(4); lead_(p2); drop(p2, 3); if (left() > 34) { quiet(4, ["worn"]); lead_(p3, ["none"]); drop(p3, 2); } more(p2, p3); lead_("hook", ["none"]); drop("hook", last4(), { again: true }); ends[outro](); },
    /** It takes its time, and then does not stop: one long way up. */
    long() { begins[intro](); quiet(4); returns(4); lead_(p2, ["none"]); drop(p2, 2); if (left() > 50) drop(p3, 2); more(p3, "hook"); lead_("hook"); drop("hook", Math.max(3, last4()), { again: true }); ends[outro === "strip" ? "midword" : outro](); },
    /** Three waves, each with less air before it. */
    waves() { begins[intro](); lead_(p2); drop(p2, 2); quiet(4); lead_("hook"); drop("hook", 3); if (left() > 30) { quiet(rand.pick(4, 8)); lead_(p3); drop(p3, 2); } more(p2, p3); lead_("hook", ["none"]); drop("hook", last4(), { again: true }); ends[outro](); },
    /** The slow half in the middle, as long as either side of it. */
    valley() { begins[intro](); lead_("hook"); drop("hook", 3); quiet(8); if (left() > 44) quiet(8); more(p2, p3); returns(4); lead_("hook", ["none"]); drop("hook", last4(), { again: true }); ends[outro](); },
    /** Two places against each other, turn about. */
    quarrel() { drop(p2, 2, { says: "cold" }); lead_("hook", ["none", "ladder"]); drop("hook", 2); quiet(4); lead_(p2); drop(p2, 2); if (left() > 38) { lead_(p3, ["none"]); drop(p3, 2); } more("hook", p3); quiet(4); lead_("hook"); drop("hook", last4(), { again: true }); ends[outro](); },
  };
  const last4 = () => clamp(Math.round((left() - 4) / 4), 2, Math.max(3, Math.min(Math.round(33 / (4 * barSeconds)), 28 - commits.length)));
  const form = turn(Object.keys(forms), "form");
  forms[form]();
  // (Fifteen commits are the fewest somebody can follow with pleasure: a short song is taken up again.)
  while (commits.length < 15) { quiet(4); lead_(p2, ["none"]); drop(p2, 2); ends.home(); }
  const story = counted(commits);
  return { title: S.title, commits: story, facts: { form, bpm, each, up, sings, intro, outro, kits: kits.slice(0, 2), bass: bassKind, bars: bar, seconds: bar * barSeconds, places: Object.fromEntries(Object.entries(places).map(([k, v]) => [k, marks(v)])) } };
}
