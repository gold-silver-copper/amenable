// From a tree to what is played: which piece of what is cut in when, every stroke and every bass note, scene by scene. All places are in sixteenths of the remix.
// It is the whole track at once, for that costs next to nothing; a short part of it is that part of the track and nothing else.

import { hand, strokes, tricked, even, REELS } from "./words.js";
import { pacesOf, semisOf } from "../song/cloth.js";
import { random } from "../sound/random.js";

/** Seconds a track lasts: at least, and at most. */
const LEAST = 62, MOST = 225;
/** Bars of a drop that are heard when it is tried, and how many of those before it. */
export const TRY = 8, BEFORE = 2;

/** What each scene does to who plays in it, in dB; `cut` is Hz under which the band is taken away, `shut` how far its top is closed (Hz, from and to), `room` how much of the voice goes there. */
const PLAIN = { voice: 0, band: 0, tape: 0, tops: 0, low: 0, own: -60, cut: 30, shut: [20000, 20000], tapeShut: [20000, 20000], room: -20, echo: -24, wear: 0 };
const DROP = { ...PLAIN, voice: 0, band: -2.5, cut: 170, room: -23, echo: -25 };

/** The song's own strokes in two bars of the remix, from its sixteenth `from` on: what comes again bar after bar. */
function ownStrokes(heard, pace, from, n) {
  const { beats, first, low, crack, hop } = heard, per = 4 * pace.beats, last = beats.length - 2, sum = [low, crack].map((e) => Array.from({ length: 2 * n }, (_, i) => {
    let s = 0;
    for (let turn = 0; turn < 4; turn++) {
      const b = (from + i + turn * 2 * n) / per, k = Math.min(last, first + Math.floor(b)), t = (beats[k] + (beats[k + 1] - beats[k]) * (b % 1)) / hop;
      let y = 0; for (let q = Math.round(t) - 3; q <= Math.round(t) + 3; q++) y = Math.max(y, e[q] ?? 0);
      s += Math.min(6, y) / 4;
    }
    return s;
  }));
  const out = [], pick = (x, hit, most) => { const top = Math.max(...x) || 1; x.map((v, i) => [v / top, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, most).filter(([v]) => v > 0.45).forEach(([v, i]) => out.push({ at: i, hit, vel: Math.min(1, 0.4 + 0.6 * v) })); };
  pick(sum[0], "kick", 9); pick(sum[1], "snare", 7);
  if (!out.some((e) => e.at === 0)) out.push({ at: 0, hit: "kick", vel: 1 });
  for (let i = 0; i < 2 * n; i += 2) out.push({ at: i, hit: "hat", vel: i % 4 ? 0.5 : 0.75 });
  // (A kick and a snare in one place are a snare.)
  return out.filter((e) => e.hit !== "kick" || e.at === 0 || !out.some((o) => o.hit === "snare" && o.at === e.at));
}

/** The scenes of a way, in order, before anybody knows where in the song they are: `{ kind, bars, where, ... }`. */
function scenesOf(way, seconds, least, most) {
  const [, open, arc, arcs, close] = way, units = ([w, ...x]) => (w === "end" ? [] : [x[0], ...units(x[1])]), many = ([w, ...x]) => (w === "end" ? [] : [x[0], ...many(x[1])]);
  const opened = open[0] === "cold" ? [] : [{ kind: "open", name: open[0], bars: 4, where: open[1] }];
  const closed = [{ kind: "close", name: close[0], bars: { quiet: 4, voice: 4, cut: 1, melt: 2 }[close[0]], where: "next" }];
  const one = (a, turn) => {
    const [breath, rise, drop] = a[0] === "arc" ? a.slice(1) : [null, ...a.slice(1)], out = [];
    if (breath) out.push({ kind: "breath", name: breath[3], bars: breath[1], where: breath[2] });
    if (rise[0] === "rise") out.push({ kind: "rise", name: rise[1], bars: 2, hush: rise[2], where: "next" }); else if (out.length) out.at(-1).hush = rise[1]; else if (rise[1]) out.push({ kind: "rise", name: ["bare"], bars: 1, hush: rise[1], where: "next" });
    const all = [drop[2], ...units(drop[3])];
    all.forEach((unit, i) => out.push({ kind: "drop", unit, bars: 4, where: i ? "next" : drop[1], first: !i, last: i === all.length - 1, turn, i }));
    return out;
  };
  const written = [arc, ...many(arcs)], told = written.map(one), long = (all) => all.flat().reduce((s, x) => s + x.bars, 0) * seconds;
  // Too short, it goes on with what it has, told by somebody else: his drums are the other's, and the other's his.
  for (let i = 0; long([opened, ...told, closed]) < least; i++) told.push(one(written[i % written.length], told.length).map((s) => ({ ...s, swapped: i % 2 === 0 })));
  // Too long, it loses an arc from its middle, if there is enough without; and else some of its longest drop.
  while (told.length > 1 && long([opened, ...told, closed]) > most && long([opened, told[0], ...told.slice(2), closed]) >= least) told.splice(1, 1);
  while (long([opened, ...told, closed]) > most) { const a = told.reduce((x, y) => (y.length > x.length ? y : x)), k = a.findLastIndex((s) => s.kind === "drop" && !s.first); if (k < 0) break; a.splice(k, 1); }
  return [...opened, ...told.flat(), ...closed];
}

/**
 * Plays a tree in the mind: `{ pace, semis, n (sixteenths of a bar), long, scenes, cuts, strokes, basses, tapes }`. A cut is `{ who, at, len, src }` and what is done to it: `who` is `voice`, `band`, `own` (the song's drums), `one` or `two`
 * (the tapes), and `src` the sixteenth it is taken from: of the song's grid, or of a tape's two bars.
 */
export function express(tree, heard) {
  const [, paceName, pitch, one, two, ka, kb, kc, low1, low2, tops1, tops2, voice1, voice2, band1, band2, wear, weight, way] = tree;
  const paces = pacesOf(heard), pace = paces[Math.min(paces.length - 1, ["near", "over", "far"].indexOf(paceName))], semis = semisOf(pitch, pace), { meter, phrases } = heard;
  const n = 4 * meter, eighths = 2 * meter, seconds = (n * pace.step) / 48000, songBar = n * pace.beats, all = songBar * heard.bars, songSeconds = heard.frames / 48000;
  const scenes = scenesOf(way, seconds, Math.max(LEAST, Math.min(120, 0.62 * songSeconds)), Math.min(MOST, Math.max(100, 1.15 * songSeconds)));
  const named = { a: ka, b: kb, c: kc }, cuts = [], hits = [], basses = [], lows = [low1, low2], die = random("hands");

  // ---- Where in the song each scene is ----
  const turn = { hook: 0, quiet: 0, verse: 0 };
  let cursor = Math.max(0, phrases[heard.quiets[0]].bar) * songBar, at = 0;
  const sorted = { hook: heard.hooks, quiet: heard.quiets, verse: heard.verses };
  for (const s of scenes) {
    if (s.where !== "next") { const list = sorted[s.where]; cursor = phrases[list[turn[s.where]++ % list.length]].bar * songBar; }
    // (A song that is nearly over is begun again at its hook, not at its silence.)
    if (cursor + s.bars * n > all && all > s.bars * n) cursor = phrases[heard.hooks[turn.hook++ % heard.hooks.length]].bar * songBar;
    s.at = at; s.src = cursor; at += s.bars * n; cursor += s.bars * n;
    s.mix = { ...(s.kind === "drop" ? DROP : PLAIN) };
  }
  const long = at, rootAt = (src) => { const h = Math.floor((((src % all) + all) % all) / (songBar / heard.halves)); return heard.roots[h % heard.roots.length] ?? 0; };
  /** A root as a note a loudspeaker can still play: 41 to 78 Hz. */
  const bassNote = (src, up = 0) => { let m = 24 + ((rootAt(src) + semis) % 12 + 12) % 12; if (m < 28) m += 12; return m + up; };
  const voicedAt = (src) => heard.voiced[Math.floor((((src % all) + all) % all) / (2 * pace.beats))] ?? 0;
  /** In which eighths of a bar of a scene somebody begins to sing, and where nobody does. */
  const context = (s) => ({ n: eighths, sung: (bar) => Array.from({ length: eighths }, (_, i) => i).filter((i) => { const x = s.src + bar * n + 2 * i; return voicedAt(x) > 0.45 && voicedAt(x - 2) < 0.6 * voicedAt(x); }), still: (bar) => Array.from({ length: eighths }, (_, i) => i).filter((i) => voicedAt(s.src + bar * n + 2 * i) < 0.2) });

  // ---- What is cut ----
  /** Plays a row of cells for one bar: `base` is the sixteenth its first is taken from, `round` how long what is cut goes before it comes again (a tape), or nothing. */
  const lay = (who, from, row, base, round = 0, more = {}, till = from + n) => {
    for (let i = 0; i < row.length; i += row[i].long) {
      const c = row[i], a = from + 2 * i, len = Math.min(2 * c.long, till - a);
      if (len <= 0) break;
      if (c.gone) continue;
      const src = round ? (((base + 2 * c.at) % round) + round) % round : base + 2 * c.at, cut = { who, at: a, len, src, vel: 1, ...more };
      if (c.crush) cut.crush = true;
      if (c.thrown) cut.thrown = true;
      if (c.gap) { if (len > 1) cuts.push({ ...cut, len: len / 2, done: "gap" }); continue; }
      if (c.stop) { cuts.push({ ...cut, stop: true, done: "stop" }); continue; }
      if (c.slow) { cuts.push({ ...cut, rate: 0.5, done: "slow" }); continue; }
      if (c.stagger) { [0, 0.75, 1.5].forEach((d, k) => cuts.push({ ...cut, at: a + d, len: Math.min(0.75, len - d), vel: [1, 0.72, 0.85][k], side: [0, -0.5, 0.5][k], done: "stagger" })); continue; }
      if (c.gate) { for (let k = 0; k < c.gate; k++) cuts.push({ ...cut, at: a + (k * len) / c.gate, src: src + (k * len) / c.gate, len: (0.55 * len) / c.gate, done: "gate" }); continue; }
      if (c.zoom) { const parts = [0.25, 0.2, 0.15, 0.12, 0.1, 0.08, 0.06, 0.04]; let t = 0; parts.forEach((p, k) => { cuts.push({ ...cut, at: a + t * len, len: p * len, semis: k, vel: 0.75 + 0.03 * k, done: "zoom" }); t += p; }); continue; }
      if (c.times > 1) {
        // (A roll in the dust swells; who runs up a stair says so by his pitch.)
        for (let k = 0; k < c.times; k++) cuts.push({ ...cut, at: a + (k * len) / c.times, len: len / c.times, rev: !!c.rev, semis: c.steps ? Math.round((c.climb * k) / (c.times - 1)) : 0, vel: c.steps ? 0.9 : k ? 0.68 + (0.3 * k) / (c.times - 1) : 1, done: c.steps ? "stairs" : "roll" });
        continue;
      }
      if (c.rev) { cuts.push({ ...cut, rev: true, done: "back" }); continue; }
      cuts.push({ ...cut, ...(c.at !== i && { done: "moved" }) });
    }
  };
  const plain = Array.from({ length: eighths }, (_, i) => ({ at: i, times: 1, long: 1 }));
  /** Voice or band through a scene, as it is `treated`. */
  const treat = (who, s, treated, to, till, more = {}) => {
    const [word, ...x] = treated;
    for (let bar = 0; bar < s.bars; bar++) {
      const from = s.at + bar * n, base = s.src + bar * n;
      if (from >= till) break;
      const go = (row, extra = {}) => lay(who, from, row, base, 0, { ...more, ...extra }, Math.min(till, from + n));
      if (word === "whole") go(plain);
      else if (word === "cut") go(hand(x[0], { ...to, bar }, named));
      else if (word === "call") go(bar % 2 ? hand(x[0], { ...to, bar }, named) : plain);
      else if (word === "said") { const from_ = to.sung(bar - (bar % 2))[0] ?? to.sung(0)[0] ?? 0, k = x[0]; go(plain.map((c, i) => ({ ...c, at: from_ + (i % k) - (bar % 2) * eighths }))); }
      else if (word === "pump") go(plain.map((c, i) => (i % 2 ? c : { ...c, gone: true })));
      else if (word === "stabs") { const on = new Set(even(x[0], eighths, x[1])); go(plain.map((c, i) => (on.has(i) ? c : { ...c, gone: true }))); }
    }
  };
  /** A tape through a scene. */
  const tape = (who, s, to, how, till = s.at + s.bars * n, more = {}) => { for (let bar = 0; bar < s.bars; bar++) if (s.at + bar * n < till) lay(who, s.at + bar * n, how(bar), (bar % 2) * n, 2 * n, more, Math.min(till, s.at + (bar + 1) * n)); };

  // ---- What is struck ----
  const top = ([word, ...x], s, bar, last) => {
    const a = s.at + bar * n, hit = (kit, h, at_, vel, more) => { if (at_ < n) hits.push({ kit, hit: h, at: a + at_, vel, ...more }); };
    if (word === "hats") for (let i = 0; i < n; i += x[0]) {
      const rolls = (x[1] === "ends" && last && i >= n - 4) || (x[1] === "often" && (i === n - 2 || (bar % 2 && i === n / 2 - 2))), r = rolls ? die.pick(3, 4, 6) : 1;
      for (let k = 0; k < r; k++) hit("tight", "hat", i + (k * x[0]) / r, (i % 4 ? 0.5 : 0.75) * (rolls ? 0.7 + (0.3 * k) / r : 1), { side: 0.15 });
    }
    if (word === "claps") for (let i = 4; i < n; i += 8) hit("machine", "clap", i, 0.85);
    if (word === "bell") for (let i = 0; i < n; i += 4) hit("steel", "bell", i, i ? 0.55 : 0.75);
    if (word === "rims") for (const i of even(x[0], n, x[1])) hit("wide", "rim", i, 0.6, { side: i % 3 ? 0.4 : -0.4 });
    if (word === "stomp") { const at_ = { four: (i) => i % 4 === 0, three: (i) => [0, 6, 10].includes(i), double: (i) => i % 2 === 0 }[x[0]]; for (let i = 0; i < n; i++) if (at_(i)) hit("gabber", "kick", i, i % 4 ? 0.7 : 0.95); }
    if (word === "two") { top(x[0], s, bar, last); if (x[1][0] !== x[0][0]) top(x[1], s, bar, last); }
  };
  const [n1, n2] = [strokes(one[2], n, ownOf()), strokes(two[2], n, ownOf())];
  /** The strokes the song has itself about its hook. */
  function ownOf() { return (ownOf.is ??= ownStrokes(heard, pace, phrases[heard.hooks[0]].bar * songBar, n)); }
  const kicksOf = (who) => (who === "two" ? n2 : n1).filter((e) => e.hit === "kick").map((e) => e.at);

  // ---- The bass ----
  const bass = (which, s, who, till) => {
    const [, sound, steps, line] = lows[which];
    for (let bar = 0; bar < s.bars; bar++) {
      const a = s.at + bar * n, base = s.src + bar * n, h = n / 2;
      const on = { held: [[0, h], [h, h]], kicks: kicksOf(who).filter((k) => Math.floor(k / n) === bar % 2).map((k) => [k % n, 2]), runs: Array.from({ length: eighths }, (_, i) => [2 * i, 1.8]), offs: Array.from({ length: meter }, (_, i) => [4 * i + 2, 1.7]), gallop: Array.from({ length: meter }, (_, i) => [[4 * i, 1.8], [4 * i + 2, 0.9], [4 * i + 3, 0.9]]).flat(), answer: bar % 2 ? [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]] : [[0, h]], dotted: even(meter === 4 ? 6 : 4, n).map((i) => [i, 2.4]) }[steps].filter(([i]) => i < n).sort((x, y) => x[0] - y[0]);
      on.forEach(([i, len], k) => {
        const next = on[k + 1]?.[0] ?? n, up = { root: 0, octave: k % 2 ? 12 : 0, fifth: [0, 0, 7, 12][k % 4], slide: 0, climb: [0, 3, 5, 7, 12, 7, 5, 3][(k + 4 * (bar % 2)) % 8] }[line];
        if (a + i >= till) return;
        basses.push({ sound, at: a + i, src: base + i, len: Math.min(len, next - i, till - a - i), midi: bassNote(base + i, inKey(base + i, up)), vel: k ? 0.86 : 1, slide: line === "slide" && k % 3 === 1, bend: line === "slide" && k === on.length - 1 ? -12 : 0 });
      });
    }
  };
  /** A step over a root, moved into the song's key where it lies beside it. */
  function inKey(src, up) { const p = (((rootAt(src) + up - heard.key.tonic) % 12) + 12) % 12, scale = heard.key.mode === "major" ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10]; return up % 12 === 0 || scale.includes(p) ? up : scale.includes((p + 11) % 12) ? up - 1 : up + 1; }

  // ---- Scene by scene ----
  for (const [k, s] of scenes.entries()) {
    const to = context(s), till = s.at + s.bars * n - 4 * (s.hush ?? 0), m = s.mix, voice = [voice1, voice2], band = [band1, band2], after = scenes[k + 1];
    const crash = (at_, vel = 0.9) => hits.push({ kit: "studio", hit: "crash", at: at_, vel });
    if (s.kind === "drop") {
      let [word, ...x] = s.unit, half = false, other = s.swapped;
      while (word === "half" || word === "other") { if (word === "half") half = true; else other = !other; [word, ...x] = x[0]; }
      const swap = (w) => (other ? { one: "two", two: "one" }[w] ?? w : w), [who, how] = [swap(x[0]), x[1]], row = (bar) => { const y = hand(how, { ...to, bar }, named); return bar === s.bars - 1 && !naked ? tricked(y, [eighths - 2, ...(s.last ? [eighths - 4] : [])], x[6]) : y; };
      const naked = word === "naked", slow = (bar) => plain.map((c, i) => ({ at: (i >> 1) + (bar % 2) * (eighths / 2), times: 1, long: 1, slow: true })).map((c, i) => ({ ...c, long: i % 2 ? 1 : 2 }));
      const drums = half ? slow : row;
      if (who === "both") { tape("one", s, to, drums); tape("two", s, to, (bar) => (bar % 2 ? row(bar) : plain), undefined, { vel: 0.6, thin: true }); } else if (who === "trade") for (let bar = 0; bar < s.bars; bar++) lay(bar % 2 ? "two" : "one", s.at + bar * n, drums(bar), (bar % 2) * n, 2 * n); else tape(who, s, to, drums);
      if (naked) { treat("voice", s, voice[x[2] === "two" ? 1 : 0], to, till); m.band = -60; m.voice = 1; if (s.i % 2) { bass(0, s, who, till); } } else {
        const [lowOf, topOf, sings, plays] = [swap(x[2]), swap(x[3]), x[4], x[5]];
        if (lowOf !== "none") bass(lowOf === "two" ? 1 : 0, s, who, till);
        if (topOf !== "none") for (let bar = 0; bar < s.bars; bar++) top(topOf === "two" ? tops2 : tops1, s, bar, bar === s.bars - 1);
        treat("voice", s, voice[sings === "two" ? 1 : 0], to, till); treat("band", s, band[plays === "two" ? 1 : 0], to, till);
        if (lowOf === "none") m.cut = 90;
      }
      if (s.first) crash(s.at, 1); else if (s.i % 2 === 0) crash(s.at, 0.7);
      m.drop = true;
    } else if (s.kind === "rise") {
      // What winds up is done to all who play, and there is less and less of the song's floor.
      const words = ([w, ...x]) => (w === "both" ? x.flatMap(words) : [w]), wound = new Set(words(s.name)), bars = s.bars;
      Object.assign(m, { voice: -5, band: -10, cut: 240, tape: -8, tapeShut: [900, 16000], shut: [20000, 20000] });
      const faster = (bar) => plain.map((c, i) => { const x = (bar * eighths + i) / (bars * eighths); return { at: 2, times: x < 0.5 ? 1 : x < 0.75 ? 2 : x < 0.9 ? 3 : 4, long: 1 }; });
      if (wound.has("roll")) tape("one", s, to, faster, till); else if (wound.has("march")) tape("two", s, to, (bar) => tricked(plain, bar === bars - 1 ? [eighths - 4, eighths - 2] : [eighths - 1], ["roll", 4]), till); else if (!wound.has("bare")) tape(k % 2 ? "two" : "one", s, to, (bar) => (bar === bars - 1 ? tricked(plain, [eighths - 2], ["stairs", 8, "up"]) : plain), till);
      const rounds = (bar) => plain.map((c, i) => { const x = bar * eighths + i, held = x < bars * eighths * 0.5 ? 4 : x < bars * eighths * 0.75 ? 2 : 1; return { ...c, at: (x % held) - bar * eighths }; });
      const sung = wound.has("climb") ? (bar) => tricked(plain, bar === bars - 1 ? [0, 2, 4, 6].filter((i) => i < eighths) : [eighths - 2], ["stairs", bar === bars - 1 ? 4 : 6, "up"]) : wound.has("backwards") ? () => plain.map((c, i) => ({ ...c, at: i ^ 1, rev: true })) : wound.has("loop") ? rounds : wound.has("halt") ? (bar) => (bar === bars - 1 ? tricked(plain, [Math.max(0, eighths - 4), eighths - 2], ["stop"]) : plain) : () => plain;
      for (let bar = 0; bar < bars; bar++) { lay("voice", s.at + bar * n, sung(bar), s.src + bar * n, 0, {}, Math.min(till, s.at + (bar + 1) * n)); if (!wound.has("bare")) lay("band", s.at + bar * n, wound.has("climb") ? plain : sung(bar), s.src + bar * n, 0, {}, Math.min(till, s.at + (bar + 1) * n)); }
    } else if (s.kind === "breath") {
      const calm = s.name;
      Object.assign(m, { voice: -6, band: -12, room: -13, echo: -17, own: -60 });
      if (calm === "voice") { m.band = -20; m.cut = 120; m.shut = [2600, 5000]; treat("voice", s, ["whole"], to, till); treat("band", s, ["whole"], to, till); }
      if (calm === "band") { treat("voice", s, ["whole"], to, till); treat("band", s, ["whole"], to, till); m.wear = 0.35; }
      if (calm === "under") { m.shut = [380, 2400]; m.voice = -8; treat("voice", s, ["whole"], to, till); treat("band", s, ["whole"], to, till); }
      if (calm === "copy") { m.wear = 1; m.band = -11; m.shut = [5200, 3400]; treat("voice", s, ["call", ["also", ["last"], ["back"], ["a"]]], to, till); treat("band", s, ["whole"], to, till); }
      if (calm === "ticks") { m.band = -14; treat("voice", s, ["whole"], to, till); treat("band", s, ["pump"], to, till); for (let bar = 0; bar < s.bars; bar++) top(["two", ["hats", 2, "ends"], ["rims", 3, 1]], s, bar, bar === s.bars - 1); m.tops = -7; }
      if (calm === "half") {
        // Half as fast, with an 808 that slides: what trap is made of.
        m.voice = -5; m.band = -13; m.cut = 150; m.tops = -6; m.low = -5;
        treat("voice", s, ["call", ["b"]], to, till); treat("band", s, ["whole"], to, till);
        for (let bar = 0; bar < s.bars; bar++) { top(["hats", 2, "often"], s, bar, false); hits.push({ kit: "tight", hit: "clap", at: s.at + bar * n + n / 2, vel: 0.9 }); basses.push({ sound: "808", at: s.at + bar * n, len: bar % 2 ? 6 : 10, midi: bassNote(s.src + bar * n), vel: 0.95, bend: bar % 2 ? 12 : 0 }); if (bar % 2) basses.push({ sound: "808", at: s.at + bar * n + 10, len: Math.min(5, n - 10), midi: bassNote(s.src + bar * n + 10), vel: 0.85 }); }
      }
    } else if (s.kind === "open") {
      Object.assign(m, { voice: -7, band: -12, room: -14, echo: -18, wear: 0.5, shut: [700, 9000] });
      treat("band", s, ["whole"], to, till);
      if (s.name !== "tape") treat("voice", s, ["whole"], to, till);
      if (s.name === "voice") { m.band = -22; m.shut = [3000, 3000]; m.voice = -5; }
      if (s.name === "tape") { tape("one", s, to, (bar) => (bar === s.bars - 1 ? tricked(plain, [eighths - 1], ["roll", 4]) : plain), till); m.tape = -9; m.tapeShut = [500, 5000]; }
    } else {
      Object.assign(m, { voice: -7, band: -12, room: -12, echo: -16, wear: 0.6, shut: [9000, 500], out: s.name !== "cut" });
      if (s.name === "cut") { crash(s.at, 1); lay("one", s.at, plain.slice(0, 1), 0, 2 * n); lay("voice", s.at, plain.slice(0, 1).map((c) => ({ ...c, thrown: true })), s.src); lay("band", s.at, plain.slice(0, 1), s.src); m.band = -4; m.shut = [20000, 20000]; } else if (s.name === "melt") { for (let i = 0; i < 2; i++) for (const who of ["voice", "band", "one"]) cuts.push({ who, at: s.at + i * n, len: n, src: who === "one" ? 0 : s.src, vel: i ? 0.4 : 0.8, stop: true, done: "stop" }); m.shut = [16000, 900]; } else { treat("voice", s, ["whole"], to, till); if (s.name === "quiet") treat("band", s, ["whole"], to, till); }
    }
    // What is coming is heard before it is there: its first stroke, the other way round. (Not always.)
    if (after?.first && !s.hush && k % 2) hits.push({ kit: "studio", hit: "crash", at: after.at - 8, len: 8, vel: 0.5, rev: true });
  }

  // Where one piece goes on from the very place the last has come to, that is no cut.
  const joined = [], open = new Map();
  for (const c of cuts.filter((c) => c.len > 0.02).sort((a, b) => a.at - b.at || (a.who < b.who ? -1 : 1))) {
    const key = c.who, p = open.get(key);
    if (p && !c.done && !p.done && !c.thrown && !p.thrown && !c.crush && !p.crush && c.vel === p.vel && !!c.thin === !!p.thin && Math.abs(p.at + p.len - c.at) < 1e-6 && Math.abs(p.src + p.len - c.src) < 1e-6) { p.len += c.len; continue; }
    const own = { ...c }; joined.push(own); open.set(key, own);
  }
  const firsts = scenes.filter((s) => s.first);
  return {
    pace, semis, n, meter, long, seconds: (long * pace.step) / 48000, scenes, cuts: joined, strokes: hits.sort((a, b) => a.at - b.at), basses: basses.filter((b) => b.len > 0.05).sort((a, b) => a.at - b.at),
    tapes: { one: { kit: one[1], strokes: n1, bpm: REELS[one[3]] }, two: { kit: two[1], strokes: n2, bpm: REELS[two[3]] } }, wear, weight, drop: firsts[0]?.at ?? 0, drops: firsts.map((s) => s.at),
  };
}
/** The part of a track that is heard when it is tried: from two bars before its first drop, eight bars. */
export const tryOf = (score, drop = score.drop) => { const from = Math.max(0, drop - BEFORE * score.n); return [from, from + TRY * score.n]; };
