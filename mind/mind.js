// The improviser. It is asked for one bar after another and knows no more of the future than what it means to do next; what it has done it remembers, and does not like to do again
// soon. It has a course for the whole evening (scenes.js), and goes through it by phrases: a phrase is a scene, a place in the song, a figure it keeps coming back to, and a way out
// into the next one. Whoever listens may push it (`push`): then it answers from the next beat on.
//
// All it is at is in `s`, which is plain data: put back an older `s` and it is who it was then. What it knows of the song (`known`, ears/) may grow while it plays.

import { clamp } from "../players/dsp.js";
import { RATE } from "../ears/file.js";
import { LEVEL, mean } from "../ears/glance.js";
import { SCALES, ranked } from "../ears/study.js";
import { Bar } from "./bar.js";
import { bassLine, cracks, floodBeat, halfBeat, line, madeBreak, stompBeat } from "./groove.js";
import { Luck } from "./luck.js";
import { MOVES } from "./moves.js";
import { COURSES, SCENES } from "./scenes.js";
import { TURNS } from "./turns.js";

const ALL = ["song", "voice", "break"];
/** Bars after which what was done is half forgotten; and after which a push has half worn off. */
const FORGETS = 26, TIRES = 14;
/** The slowest and the fastest it goes. */
const SLOWEST = 160, FASTEST = 206;

export class Mind {
  /** `seconds` is how long the evening is to be, if it is not to say so itself. */
  constructor(known, { seed = 1, seconds = null } = {}) {
    this.known = known; this.s = {}; this.luck = new Luck(this.s, `amenable ${seed} ${known.frames} ${Math.round(known.bpm)}`);
    const { luck } = this, song = known.frames / RATE, course = luck.pick(Object.keys(COURSES));
    let at = 0;
    const acts = COURSES[course].map(([until, heat, what = ""], i, all) => { const from = i ? all[i - 1][0] : 0, w = (until - from) * luck.between(0.8, 1.25); at += w; return [at, clamp(heat + luck.between(-0.06, 0.06), 0, 1), what]; });
    Object.assign(this.s, {
      bar: 0, f: 0, total: Math.round(clamp(seconds ?? clamp(song * luck.between(0.62, 0.78), 80, 205), 20, 600) * RATE), course, acts: acts.map(([u, h, w]) => [u / at, h, w]),
      done: {}, taste: {}, visits: {}, at: 0, drops: 0, last: null, plan: null, next: null, push: 0, odd: luck.chance(0.3) ? 0.3 : 0.1, sing: 0, tear: null, answer: null, over: false, pushed: {}, first: known.first, meter: known.meter,
      ...this.paced(),
    });
  }
  keep() { return JSON.stringify(this.s); }
  back(text) { this.s = JSON.parse(text); this.luck.state = this.s; this.fits(); }

  // ---- How fast, how high ----

  /** A pace for the evening: `per` of its beats to one of the song's. Near one at which the song need hardly be bent; and either its pitch goes along with its speed, as a tape's does, or it is held. */
  paced() {
    const { luck, known } = this, all = [];
    for (const per of [1, 2]) for (let tempo = SLOWEST; tempo <= FASTEST; tempo += 2) { const by = 12 * Math.log2(tempo / known.bpm / per); all.push([{ tempo, per, by }, Math.exp(-((Math.abs(by) / 3) ** 2)) + 0.01 * Math.exp(-Math.abs(by) / 2)]); }
    let { tempo, per, by } = luck.weighed(all);
    // (If it can go exactly as fast as it was recorded, it does.)
    if (Math.abs(by) < 0.35) { tempo = known.bpm * per; by = 0; }
    const semis = luck.weighed([0, 1, 2, 3, 4, -1, -2, -3].map((x) => [x, (x === 0 ? 1 : 0.55) * Math.exp(-(((x - by) / 2.6) ** 2))]).concat([[by, by > -4.2 && by < 5.2 ? 1.6 : 0]]));
    return { tempo, per, semis };
  }
  get S() { return this.known.meter * 4; }
  /** Beats of the song in one of our sixteenths. */
  get beat() { return 1 / (4 * this.s.per); }
  get sings() { return !!this.known.sings; }

  // ---- What it remembers ----

  /** One of `[what, how gladly]`: what was taken lately is taken less gladly, and what has not been for long, more. But everybody has things he loves and things he never does, and who it is tonight is the seed's to say: or all evenings would be made of the same. */
  choose(kind, all) {
    const { s, luck } = this, [strong, least] = kind === "scene" ? [1.3, 0.3] : [1, 0.03], what = luck.weighed(all.map(([x, w]) => {
      const name = `${kind} ${x}`, last = s.done[name], taste = (s.taste[name] ??= Math.round(100 * Math.exp(luck.between(-strong, strong))) / 100);
      return [x, w * taste * (last === undefined ? 1 : least + (1 - least) * (1 - 0.5 ** ((s.bar - last) / FORGETS)) ** 1.5)];
    }));
    s.done[`${kind} ${what}`] = s.bar;
    return what;
  }

  // ---- What it knows, or guesses while it does not ----

  /** The song in places to begin at: `{ bar, much, loud, voice, odd }`. */
  places() {
    const { known } = this;
    if (known.hooks) return known.hooks;
    if (this.guess?.of !== known) {
      const { meter, bars } = known, loud = Array.from({ length: bars }, (_, bar) => mean(Array.from({ length: meter }, (_, b) => known.of("loud", bar * meter + b)))), rank = ranked(loud);
      this.guess = { of: known, places: loud.flatMap((x, bar) => (bar % 2 ? [] : [{ bar, much: rank[bar], loud: x, voice: 0, odd: bar % 4 }])) };
    }
    return this.guess.places;
  }
  /** How much of something low the song has on each step of a bar of ours, about 1. */
  feet() {
    const { known, S } = this, sum = new Float64Array(S), many = Math.min(400, Math.floor(known.count / known.meter) - 1);
    for (let bar = 0; bar < many; bar++) for (let k = 0; k < S; k++) sum[k] += known.cell("low", bar * known.meter + (k * this.beat) % known.meter);
    const m = mean(sum) || 1;
    return Array.from(sum, (x) => Math.min(2.5, x / m));
  }
  /** Whether somebody sings between two places of the song, and goes on after them. */
  singing(from, to) { return this.sings && this.known.lines.some(([a, z]) => a < to - 0.1 && z > to + 0.15 && a < from + 0.5 * (to - from) + 0.6); }

  // ---- Phrases ----

  /** Which part of the evening it is, `[until, heat, what for]`, and how many bars are left of it. */
  act() { const { s } = this, x = s.f / s.total, act = s.acts.find(([until]) => x < until - 1e-6) ?? s.acts.at(-1); return { act, left: Math.max(1, Math.round(((act[0] - x) * s.total) / this.long())) }; }
  long() { return (this.S * 60 * RATE) / this.s.tempo / 4; }

  /** Makes up its mind about a phrase that begins `ahead` bars from now. */
  phrase(ahead = 0, wish = {}) {
    const { s, luck, known, S } = this, was = s.f; s.f += ahead * this.long();
    const { act: [, hot, what], left } = this.act(); s.f = was;
    const for_ = wish.what ?? what, heat = clamp(wish.heat ?? hot + s.push * (hot > 0.5 ? 1 : 0.5) + luck.between(-0.07, 0.07), 0, 1), loud = heat > 0.62, last = s.plan;
    const bars = wish.bars ?? (for_ === "end" ? Math.min(8, Math.max(4, left)) : left >= 12 ? luck.pick(4, 8, 8, 8) : left >= 8 ? luck.pick(4, 8, 8) : left >= 6 ? 4 : left >= 3 ? left : 4);
    const has = { voice: this.sings, drums: known.stage >= 3 && known.drummer > 0.012 };
    const scene = wish.scene ?? this.choose("scene", Object.entries(SCENES).filter(([, x]) => !x.needs || has[x.needs]).map(([name, { heat: [a, b], beat }]) => {
      const out = heat < a ? a - heat : heat > b ? heat - b : 0;
      let w = Math.exp(-((out / 0.07) ** 2)) * (1 - 0.5 * Math.abs(heat - (a + b) / 2));
      if (name === last?.scene) w *= 0.12;
      if (for_ === "voice") w *= name === "solo" ? 5 : name === "bare" ? 1.5 : 0.8;
      // (The hook is first said so that it can be known again; taken apart it is later.)
      if (for_ === "hook") w *= name === "run" ? (s.drops ? 1.5 : 5) : name === "flood" ? (s.drops ? 1.5 : 0.6) : name === "grind" || (name === "shred" && !s.drops) ? 0.25 : 1;
      if (for_ === "end" && beat === "flood") w = 0;
      return [name, w];
    }).concat([["bare", 1e-6]])), how = SCENES[scene];
    // Where in the song: on from where it was, or to what is called for; to a loud place if it is to be loud; and rather to one it has not been at.
    const pace = how.song === "slow" ? 0.5 : 1, covers = Math.max(1, Math.ceil((bars * S * this.beat * pace) / known.meter)), places = this.places(), rank = ranked(places.map((p) => p.loud)), end = known.bars - Math.min(covers, 2);
    let best = null;
    places.forEach((p, i) => {
      const visited = mean(Array.from({ length: covers }, (_, k) => s.visits[p.bar + k] ?? 0)), away = Math.abs(p.bar - s.at) / Math.max(8, known.bars);
      let x = -1.1 * Math.min(0.6, away) - 0.5 * Math.abs(rank[i] - heat) - 0.55 * Math.min(2, visited) - (p.odd ? 0.2 : 0) + 0.12 * luck.next() - (p.bar > end ? 0.6 : 0) - (p.loud < 0.02 ? 1.5 : 0);
      if (for_ === "hook") x += 2.6 * p.much + (p.bar === known.hook ? (s.drops ? 0.25 : 0.7) : 0) + 0.3 * Math.min(2, visited);
      if (for_ === "voice" || how.voice === "solo" || s.sing > 0) x += 1.6 * (p.voice ?? 0);
      if (scene === "puppet") x += 0.5 * (p.voice ?? 0);
      if (!best || x > best.x) best = { x, p };
    });
    const from = wish.from ?? best.p.bar * known.meter, bar = Math.floor(from / known.meter), here = Array.from({ length: Math.min(covers, known.bars) * known.meter }, (_, b) => known.of("loud", (from + b) % (known.bars * known.meter))), level = Math.sqrt(mean(here.map((x) => x * x))) || LEVEL;
    const plan = { scene, for: for_, bars, i: 0, heat, from, pace, loud: Math.round(100 * clamp(LEVEL / level, 0.7, 2.6) ** 0.75) / 100, semis: s.semis + (wish.semis ?? (for_ === "hook" && s.drops > 1 && luck.chance(0.35) ? luck.pick(1, 2) : luck.chance(0.35 * s.odd) ? luck.pick(-5, -3, 3, 5) : 0)), form: luck.pick("AABA", "AAAB", "ABAC", "AABC", "ABAB"), late: 0, says: luck.pick(how.say) };
    if (how.song === "slow") plan.fall = luck.pick(-12, -12, -7, -5);
    this.arm(plan, how);
    // A drop that everybody waits for may let them wait.
    if (loud && last && last.heat < 0.62 && s.drops && luck.chance(0.3)) plan.late = luck.pick(0.5, 1);
    if (wish.now) plan.late = 0;
    return plan;
  }

  /** Whom it takes along into a phrase: a break and how that is cut, figures, a line for the bass. */
  arm(plan, how) {
    const { luck, S, s, known } = this, { heat } = plan;
    if (["break", "duel", "ticks", "theirs"].includes(how.beat)) {
      // (A break is kept for some phrases and then never heard again; there are not more than three at a time to choose from.)
      s.breaks ??= [];
      if (!s.breaks.length || (s.breaks.length < 3 ? luck.chance(0.6) : luck.chance(0.3))) { s.breaks.push({ ...madeBreak(luck, (k, all) => this.choose(k, all), S, this.feet()), n: 0 }); if (s.breaks.length > 3) s.breaks.shift(); }
      const b = s.breaks.filter((x) => x.steps === 2 * S).sort((a, b) => a.n - b.n)[0] ?? (s.breaks = [{ ...madeBreak(luck, (k, all) => this.choose(k, all), S, this.feet()), n: 0 }])[0];
      b.n++;
      const { n, ...spec } = b, loose = clamp((heat - 0.3) * 0.9, 0.05, 0.6); plan.spec = spec;
      plan.lines = Object.fromEntries(["A", "B", "C"].map((x) => [x, [0, 1].map((bar) => line(luck, S, bar, spec.hits, x === "A" ? loose * 0.5 : loose))]));
    }
    plan.kit = how.beat === "half" ? this.choose("machine", [["machine", 1], ["tight", 1], ["wide", 0.8], ["dusty", 1]]) : how.beat === "stomp" ? "gabber" : how.beat === "flood" ? this.choose("flood", [["blast", 1], ["gabber", 0.8], ["metal", 0.8], ["press", 0.7]]) : this.choose("under", [["tight", 1], ["press", 1], ["heavy", 0.8], ["metal", 0.8], ["gabber", 0.5]]);
    // Its figures: what it does at the same place in every bar that is like the first, so that one knows it, and so that it can be broken.
    const figure = (bold) => {
      const all = Object.entries(MOVES).filter(([, m]) => m.lens[0] <= S / 2 && !m.from).map(([name, m]) => [name, this.fond(m, heat)]), name = this.choose("move", all), m = MOVES[name], len = luck.pick(m.lens.filter((x) => x <= (bold ? S : S / 2)));
      const at = Math.max(bold ? 0 : 2, S - len - luck.pick(0, 0, 2, 4)) & ~1;
      return { name, at, len, pieces: m.does(at, len, luck), on: this.which(name) };
    };
    plan.figures = how.cuts > 0.15 ? { A: figure(false), B: figure(true), C: figure(true) } : {};
    if (how.bass.length) { const kind = this.choose("bass", how.bass.map((k) => [k, 1])); plan.bass = { kind, line: bassLine(luck, S, kind, how.beat), open: Math.round(100 * clamp(0.25 + 0.6 * heat + luck.between(-0.15, 0.15), 0.1, 1)) / 100, drive: Math.round(100 * clamp(heat - 0.15 + 0.4 * s.push, 0.15, 1)) / 100 }; }
    if (how.voice === "puppet") plan.puppet = this.puppet(plan);
  }
  /** How gladly it makes a move when it is so hot. */
  fond(m, heat) { const [a, b] = m.heat, out = heat < a ? a - heat : heat > b ? heat - b : 0; return Math.exp(-((out / 0.15) ** 2)) * (1 - m.odd * (1 - Math.min(1, 0.45 + this.s.odd))); }
  /** To what a move is done: to both tapes at once mostly, or to one while the other goes on. */
  which(name) { return this.luck.weighed([["both", name === "hole" ? 1 : 1.2], ["song", 0.7], ["break", name === "smear" || name === "thrown" ? 0 : 0.8]]); }

  /** A word that is made to dance: one syllable, a rhythm for it, and notes out of the key. */
  puppet(plan) {
    const { luck, known, S, s } = this, around = plan.from + (plan.bars * S * this.beat) / 2, scale = SCALES[known.key?.mode ?? "minor"], tonic = known.key?.tonic ?? 0;
    const words = (known.syllables ?? []).filter((w) => w.midi && w.long > 0.09 * RATE && w.long < 0.9 * RATE), near = words.filter((w) => Math.abs(w.beat - around) < 24), all = near.length > 2 ? near : words;
    let word = all.length ? luck.pick([...all].sort((a, b) => b.loud - a.loud).slice(0, 8)) : null;
    if (!word) { let best = plan.from; for (let b = plan.from; b < plan.from + plan.bars * S * this.beat; b += 0.5) if (known.cell("struck", b) - 0.6 * known.cell("low", b) + 0.4 * luck.next() > known.cell("struck", best) - 0.6 * known.cell("low", best)) best = b; word = { at: known.at(best), beat: best, long: 0.3 * RATE, midi: null }; }
    const rhythms = S === 16 ? [[0, 3, 6, 8, 11, 14], [0, 3, 6, 10, 12], [2, 6, 10, 14], [0, 2, 3, 6, 8, 10, 11, 14], [0, 4, 6, 7, 10, 12, 14, 15]] : [[0, 3, 6, 9], [0, 2, 4, 6, 9], [0, 4, 6, 10]], own = word.midi === null ? null : word.midi + plan.semis;
    const bars = [luck.pick(rhythms), luck.pick(rhythms)].map((r) => { let deg = luck.pick(0, 2, 4); return r.map((at, i) => {
      deg = clamp(deg + luck.pick(-2, -1, 0, 0, 1, 2, 3), -3, 9);
      if (own === null) return [at, luck.pick(0, 0, 3, 5, 7, -5, 12)];
      // (The nearest octave of a note of the key to the one it was sung on.)
      const pc = tonic + scale[((deg % 7) + 7) % 7] + s.semis + (known.tuning ?? 0), to = pc + 12 * Math.round((own - pc) / 12);
      return [at, Math.round(100 * (to - own + (i && luck.chance(0.12) ? 12 : 0))) / 100];
    }); });
    return { at: Math.round(word.at), long: word.long, bars };
  }

  // ---- A bar ----

  /** An empty bar, with the tapes laid in as a plan has them. */
  bench(plan, i, from = null) {
    const { s, S, known, sings } = this, how = SCENES[plan.scene], step = this.long() / S, there = known.stage >= 3, whole = how.song === "whole", own = whole ? 1 : how.beat === "theirs" ? 0 : 0.12, beat = this.beat * (plan.pace ?? 1), begin = from ?? plan.from + i * S * beat, end = known.bars * known.meter;
    const mixes = { song: there ? [1, sings ? -1 : 0, own - 1] : [1, 0, 0], voice: there && sings ? [0, 1, 0] : [0, 0, 0], break: how.beat === "theirs" ? [0, 0, 1] : null };
    const bar = new Bar({ S, step, beat, from: ((begin % end) + end) % end, pitch: plan.semis, known, mixes, gains: { song: known.gain * plan.loud, voice: known.gain * clamp(0.115 / (known.voiceLoud || 0.115), 0.7, 2.6), break: how.beat === "theirs" ? known.gain * clamp(0.13 / Math.max(0.02, known.drummer ?? 0.13), 0.7, 3.5) : 1 }, spec: plan.spec, tempo: s.tempo });
    bar.fall = plan.fall ?? 0; bar.natural = (known.at(bar.from + S * beat) - known.at(bar.from)) / (S * step); bar.plan = plan;
    return bar;
  }
  /** What goes on in a bar of a phrase before anybody cuts into it. */
  laid(bar, plan, i) {
    const { S, luck } = this, how = SCENES[plan.scene], letter = plan.form[i % 4], flow = { at: 0, len: S, from: bar.from, ...(plan.fall !== undefined && { semis: plan.fall }) };
    if (how.song === "cut" && how.beat === "duel") {
      // (Who has which beat: it is asked and answered, and in the last bar of four they both talk at once.)
      const turns = i % 4 === 3 ? [2, 0, 1, 2] : letter === "A" ? [0, 1, 0, 1] : [0, 0, 1, 1];
      for (let b = 0; b < S / 4; b++) if (turns[b] !== 1) bar.lanes.song.push({ at: 4 * b, len: 4, from: bar.pos(4 * b) });
      bar.turns = turns; bar.gaps = true;
    } else if (how.song === "stabs") { for (const [at, len] of letter === "A" ? [[0, 2], [6, 2], [10, 1]] : [[0, 1], [3, 1], [6, 2], [S - 4, 4]]) if (at < S) bar.lanes.song.push({ at, len, from: bar.pos(at) }); bar.gaps = true; }
    else bar.lanes.song.push({ ...flow });
    if (bar.mixes.voice[1]) {
      if (how.voice === "puppet") for (const [at, semis] of plan.puppet.bars[i % 2]) { const next = plan.puppet.bars[i % 2].find(([x]) => x > at)?.[0] ?? S; bar.lanes.voice.push({ at, len: Math.min(next - at, 0.5 + plan.puppet.long / bar.step), sample: plan.puppet.at, semis, echo: 0.12 }); }
      else bar.lanes.voice.push({ ...flow });
    } else if (how.voice === "puppet") { for (const [at, semis] of plan.puppet.bars[i % 2]) if (at % 4 || letter !== "A") { bar.clear(at, 1.5, ["song"]); bar.lanes.song.push({ at, len: 1.5, sample: plan.puppet.at, semis }); } }
    if (plan.spec && how.beat !== "ticks") {
      if (how.beat === "theirs") bar.lanes.break.push(...plan.lines[letter][i % 2].map(([at, len, src]) => ({ at, len, src: src % S })));
      else bar.lanes.break.push(...plan.lines[letter][i % 2].map(([at, len, src]) => ({ at, len, src })));
      if (bar.turns) for (let b = 0; b < S / 4; b++) if (bar.turns[b] === 0) bar.clear(4 * b, 4, ["break"]);
    }
    if (how.beat === "ticks" && plan.heat > 0.12) for (let k = 0; k < S; k += 4) if (i || k) bar.hit(k + (k % 8 ? 0 : 2), luck.pick("rim", "hat", "hat"), 0.22 + 0.3 * plan.heat, { kit: "room", pan: 0.3 });
    if (how.beat === "half") for (const [at, hit, vel, semis] of halfBeat(luck, S, i, plan.heat)) bar.hit(at, hit, vel, { kit: plan.kit, semis });
    if (how.beat === "flood") for (const [at, hit, vel, semis] of floodBeat(luck, S, i, i % 4 === 2 && plan.kit !== "gabber" ? "feet" : plan.kit === "gabber" ? "feet" : "blast")) bar.hit(at, hit, vel * 0.9, { kit: plan.kit, semis });
    if (how.beat === "stomp") for (const [at, hit, vel, semis] of stompBeat(luck, S, i)) bar.hit(at, hit, vel, { kit: plan.kit, semis });
    // Under a break that has to carry a crowd lies something heavier, where the bar leans.
    if (how.beat === "break" && plan.heat > 0.6) { bar.hit(0, "kick", 0.9, { kit: plan.kit, gain: 0.8 }); for (const k of cracks(S)) bar.hit(k, "snare", 0.85, { kit: plan.kit, gain: 0.62 }); }
    bar.settle();
  }
  /** The bass's part of it, on the note the song stands on there. */
  grounded(bar, plan, i) {
    const { known, S } = this, { bass } = plan;
    if (!bass || !known.roots) return;
    for (const [at, len, up, slide] of bass.line) {
      const k = at - (i % 2) * S;
      if (k < 0 || k >= S) continue;
      const root = known.of("roots", bar.pos(Math.floor(k / 2) * 2)) + bar.pitch + (known.tuning ?? 0) + (plan.fall ?? 0), low = 28.2 + ((((root - 28.2) % 12) + 12) % 12);
      bar.notes.push({ at: k, len: Math.min(len, S - k), midi: Math.round(100 * (low + (low + up > 47 ? up - 12 : up))) / 100, vel: 0.92, kind: bass.kind, slide: !!slide, open: bass.open, drive: bass.drive });
    }
  }
  /** Which tapes a move may touch there: never a voice in the middle of what it has to say, unless it is a scene for that. */
  under(bar, on, at, len) {
    const how = SCENES[bar.plan.scene], lanes = on === "both" ? ["song", "break"] : [on];
    if (on !== "break" && bar.mixes.voice[1] && (how.voice === "cut" || (how.voice === "left" && this.s.sing <= 0 && !this.singing(bar.pos(at), bar.pos(at + len))))) lanes.push("voice");
    return lanes;
  }
  move(bar, { name, at, len, pieces, on }) {
    const lanes = this.under(bar, on, at, len);
    if (name === "hole" && on === "both") bar.silence(at, len, bar.mixes.voice[1] && !lanes.includes("voice") ? ["voice"] : []); else bar.lay(lanes, at, len, pieces);
    bar.did.push(name);
  }

  /** The next bar, from step `first` of it on: `{ f, n, step, S, first, tempo, events, drawn, says, scene, heat, before }`. */
  bar(first = 0) {
    const { s, luck, S } = this, before = this.keep(), tearing = s.tear !== null;
    if (!tearing && !s.answer && (!s.plan || s.plan.i >= s.plan.bars || s.plan.S !== S)) { s.last = s.plan?.scene ?? null; const was = s.plan; s.plan = s.next && s.next.S === S ? s.next : { ...this.phrase(), S }; s.next = null; this.enter(s.plan, was); }
    let bar, says;
    if (s.answer) [bar, says] = this.answered(first);
    else if (tearing) [bar, says] = this.torn(first);
    else [bar, says] = this.played();
    const n = Math.round(this.long()) - Math.round(first * bar.step), out = { i: s.bar, f: s.f, n, step: bar.step, S, first, tempo: s.tempo, scene: s.plan?.scene ?? "", heat: bar.heat ?? s.plan?.heat ?? 0.5, says, did: [...new Set(bar.did)], at: Math.round(Math.max(0, this.known.at(bar.pos(first)))), before };
    // (Its first step may be long over: it is written as if it had begun back then.)
    out.events = [...(bar.hush ? [{ f: s.f, t: "hush", ...bar.hush }] : []), ...bar.written(s.f - Math.round(first * bar.step), first)];
    out.drawn = bar.drawn(first);
    s.f += n; s.bar++; s.push *= 0.5 ** (1 / TIRES); s.sing = Math.max(0, s.sing - 1);
    return out;
  }
  /** A new phrase is begun: the place in the song it is at from now on, and what it counts. */
  enter(plan, was) {
    const { s, known, S } = this, covers = Math.ceil((plan.bars * S * this.beat * plan.pace) / known.meter), bar = Math.floor(plan.from / known.meter);
    for (let k = 0; k < covers; k++) s.visits[bar + k] = (s.visits[bar + k] ?? 0) + 1;
    s.at = (((bar + covers) % known.bars) + known.bars) % known.bars;
    plan.drop = plan.heat > 0.62 && (!was || was.heat < 0.62);
    if (plan.drop) s.drops++;
  }

  played() {
    const { s, luck, S } = this, { plan } = s, { i } = plan, how = SCENES[plan.scene], bar = this.bench(plan, i), last = i === plan.bars - 1, letter = plan.form[i % 4];
    this.laid(bar, plan, i); this.grounded(bar, plan, i);
    if (i === 0) for (const [knob, to] of Object.entries(this.stands(plan, how))) bar.desk(knob, to, 0, plan.drop ? 0 : 0.5);
    let late = false;
    if (i < plan.late) {
      // It does not come. Somebody is left alone with what he was saying; and then it does.
      const until = plan.late === 1 ? S : S / 2;
      bar.silence(0, until, ["song", "voice"]); bar.desk("songFloor", 420, 0, 0); bar.desk("songFloor", how.knobs.songFloor ?? 25, until - 0.5, 0.3); late = true;
      if (until < S) bar.hit(until, "crash", 0.9, { kit: "metal", gain: 0.8 });
    } else if ((i === 0 && plan.drop) || (plan.late === 1 && i === 1)) bar.hit(0, luck.pick("crash", "crash", "china"), 1, { kit: luck.pick("metal", "break", "studio"), gain: 0.9 });
    // What it has made up its mind to do in bars like this one; the first of a phrase is said plainly.
    const figure = plan.figures[letter];
    if (figure && i > 0 && !late && !(last && figure.len > S / 2)) this.move(bar, figure);
    // And what comes to it on the way: more of it as the phrase goes on.
    const many = how.cuts * (0.45 + 0.9 * plan.heat) * (i === 0 ? 0.4 : 0.7 + (0.8 * (i % 4)) / 3) * 2.1;
    for (let n = Math.floor(many + luck.next()); n > 0 && !late; n--) {
      const name = this.choose("move", Object.entries(MOVES).map(([k, m]) => [k, this.fond(m, plan.heat)])), m = MOVES[name], len = luck.pick(m.lens.filter((x) => x <= S)), room = S - len, least = Math.max(i === 0 ? 4 : m.from ? m.from(len) : 2, m.from?.(len) ?? 0);
      if (least > room) continue;
      const at = (least + 2 * luck.int(0, (room - least) >> 1)) & ~1;
      this.move(bar, { name, at, len, pieces: m.does(at, len, luck), on: this.which(name) });
    }
    let says = i === 0 ? plan.says : late ? "" : bar.did.length && luck.chance(0.6) ? `it ${MOVES[bar.did.at(-1)].say}` : "";
    if (late) says = "it lets you wait";
    plan.i++;
    if (last) { const ended = this.ends(bar, plan); if (ended) says = ended; }
    return [bar, says];
  }
  /** How the desk stands in a phrase: every knob it ever touches, for the last phrase may have left it anywhere. */
  stands(plan, how) {
    const { s } = this, k = { song: 0, songFloor: 30, songLid: 20000, voice: 0, voiceFloor: 110, voiceLid: 20000, drums: -8, drumsFloor: 25, drumsLid: 20000, torn: 0.2, bass: -11, duck: 0.35, worn: 0.12, room: -9, echo: -9, again: 0.4, lid: 20000, all: 2, ...how.knobs };
    k.waits = Math.round((this.long() / this.S) * this.luck.pick(3, 3, 6, 2)); k.worn = clamp(k.worn + 0.3 * Math.max(0, s.odd - 0.2), 0, 0.9); k.torn = clamp(k.torn + 0.3 * s.push, 0, 0.9);
    // (With nobody else about, the song may come forward.)
    if (s.sing > 0) { k.voice += 1.5; k.drums -= 5; k.bass -= 2; }
    return k;
  }
  /** The way out of a phrase, into the one that comes: it is thought of now, so that the way out can point at it. */
  ends(bar, plan) {
    const { s, luck, S } = this;
    if (s.f + this.long() * 1.5 >= s.total) { s.over = true; const how = this.choose("end", [["brake", 1], ["word", 1], ["dark", 1]]); return TURNS.end[how](bar, S, luck); }
    s.next = { ...this.phrase(1), S };
    const by = s.next.heat - plan.heat, where = by > 0.22 ? "up" : by < -0.22 ? "down" : "on", all = Object.entries(TURNS[where]).map(([name, t]) => [name, t.fits?.(s.next, plan, this) ?? 1]), name = this.choose("turn", all);
    bar.did.push(name);
    return TURNS[where][name].does(bar, S, luck, s.next, this) ?? "";
  }

  // ---- Whoever listens ----

  /**
   * Somebody's hand: `drop`, `tear` and `whole` (it is let go), `breathe` and `breathed`, `heavier`, `stranger`, `sing`, `hook`. What it does about it begins at step `first` of the
   * bar it is about to write. The same wish twice is not answered the same way.
   */
  push(what, first = 0) {
    const { s, luck } = this, often = (s.pushed[what] = (s.pushed[what] ?? 0) + 1);
    // (Who is still being played with does not stop at the end of the evening.)
    if (s.f > 0.86 * s.total || s.over) { s.total = s.f + Math.round(12 * this.long()); s.over = false; s.acts = s.acts.map(([u, h, w], i, all) => (i < all.length - 1 ? [Math.min(u, 0.9), h, w] : [1, h, w])); }
    s.next = null;
    if (what === "tear") { s.tear = 0; s.answer = null; return; }
    if (what === "whole") s.tear = null;
    if (what === "heavier") s.push = clamp(s.push + 0.35, 0, 1);
    if (what === "stranger") s.odd = clamp(s.odd + 0.3, 0, 1);
    if (what === "sing") s.sing = 8;
    if (what !== "tear") s.tear = null;
    s.answer = { what, often: luck.chance(0.2) ? often + 1 : often };
  }
  /** The rest of the bar in which it was pushed. Then comes a phrase that is about it. */
  answered(first) {
    const { s, luck, S, known } = this, { what, often } = s.answer, was = s.plan ?? { ...this.phrase(), S }, rest = S - first, hot = was.heat;
    s.answer = null;
    const go = (wish) => { s.plan = { ...this.phrase(0, { now: true, ...wish }), S }; this.enter(s.plan, was); }, on = (plan, from) => { const bar = this.bench(plan, 0, from); this.laid(bar, plan, 0); this.grounded(bar, plan, 0); return bar; };
    const here = was.from + Math.max(0, was.i - (first ? 1 : 0)) * S * this.beat * was.pace;
    let bar, says;
    if (what === "drop" || what === "breathed") {
      // At the very beginning of a bar it comes at once. Else there is just time to take a run at it.
      const wish = { heat: clamp(0.88 + 0.06 * often, 0, 1), what: often % 3 === 2 ? "new" : "hook", bars: 8, ...(hot > 0.8 && { scene: this.choose("scene", [["flood", 1], ["stomp", 1], ["shred", 0.8], ["run", 0.5]]) }) };
      if (first === 0) { go(wish); s.plan.drop = true; const r = this.played(); r[0].hush = { all: true, edge: 200 }; r[1] = "there"; return r; }
      go(wish); s.plan.drop = true;
      bar = on(was, here);
      if (hot > 0.75 || rest <= 4) { bar.silence(first, rest); bar.lay(["song", "voice"], S - 2, 2, [{ at: S - 2, len: 2, src: S, back: true }]); says = "a hole, and then"; }
      else { bar.silence(first, rest, ["song", "voice", "break"]); bar.lay(ALL, first, rest, this.windup(first, rest)); this.rolled(bar, first, rest); says = "it takes a run at it"; }
      bar.hush = { all: hot > 0.75, bass: true, edge: 200 };
    } else if (what === "breathe") {
      const from = this.sings ? this.lineNear(here) : here;
      go({ scene: this.sings && often % 2 ? "solo" : often % 3 === 2 ? "drown" : "bare", heat: 0.06, what: "voice", bars: 64, from: from + rest * this.beat }); s.plan.figures = {}; s.plan.late = 0;
      if (s.plan.pace !== 1) s.plan.from = from + rest * this.beat * 0.5;
      bar = on(s.plan, from - first * this.beat * s.plan.pace); bar.hits = []; for (const [k, to] of Object.entries(this.stands(s.plan, SCENES[s.plan.scene]))) bar.desk(k, to, first, 1);
      bar.hush = { bass: true, all: false, edge: 900 }; says = "it breathes";
    } else if (what === "whole") {
      go({ heat: Math.max(0.7, hot), bars: 4 + (4 - (s.bar % 4)) % 4 });
      bar = on(s.plan, s.plan.from - S * this.beat * s.plan.pace); s.plan.drop = false; bar.hit(first, "crash", 1, { kit: "metal", gain: 0.8 }); for (const [k, to] of Object.entries(this.stands(s.plan, SCENES[s.plan.scene]))) bar.desk(k, to, first, 0);
      bar.hush = { all: true, edge: 200 }; says = "and whole again";
    } else if (what === "heavier") {
      go({ heat: clamp(Math.max(hot, 0.6) + 0.2, 0, 1), scene: this.choose("scene", often > 2 ? [["stomp", 1], ["flood", 1], ["grind", 1]] : [["grind", 1.2], ["run", 0.8], ["stomp", 0.7]]), bars: 8 });
      bar = on(s.plan, s.plan.from - S * this.beat * s.plan.pace); bar.hits.push({ at: first, hit: "kick", vel: 1, kit: "gabber" }, { at: first, hit: "crash", vel: 1, kit: "metal", gain: 0.8 });
      for (const [k, to] of Object.entries(this.stands(s.plan, SCENES[s.plan.scene]))) bar.desk(k, to, first, 0);
      if (known.roots) { const low = 28.2 + ((((known.of("roots", bar.pos(first)) + s.semis - 28.2) % 12) + 12) % 12); bar.notes = [{ at: first, len: rest, midi: low + 12, vel: 1, kind: "rust", slide: false, open: 0.7, drive: 0.9 }, { at: first + 0.5, len: rest - 0.5, midi: low, vel: 1, kind: "rust", slide: true, open: 0.7, drive: 0.9 }]; }
      bar.hush = { all: false, bass: true, edge: 200 }; says = often > 2 ? "all it has" : "heavier";
    } else if (what === "stranger") {
      const by = luck.pick(-5, -3, 3, 5, 7, -12);
      go({ semis: often % 2 ? by : 0, bars: 4, heat: hot }); s.plan.says = "somewhere else";
      bar = on(was, here); const odd = Object.entries(MOVES).filter(([, m]) => !m.from && m.lens.some((x) => x <= rest)).map(([k, m]) => [k, m.odd ** 2]);
      for (let at = first; at < S;) { const name = this.choose("move", odd.filter(([k]) => MOVES[k].lens.some((x) => x <= S - at)).concat([["back", 1e-6]])), len = luck.pick(MOVES[name].lens.filter((x) => x <= S - at)); if (!len) break; bar.lay(ALL, at, len, MOVES[name].does(at, len, luck)); bar.did.push(name); at += len; }
      bar.desk("worn", 0.8, first, 1); bar.hush = { all: false, edge: 200 }; says = "stranger";
    } else if (what === "sing") {
      const from = this.lineNear(here);
      go({ scene: hot > 0.6 && this.sings ? "run" : this.sings ? luck.pick("trap", "skip") : "bare", heat: Math.min(hot, 0.6), what: "voice", bars: 8, from: from + rest * this.beat }); s.plan.figures = {};
      bar = on(s.plan, from - first * this.beat); bar.silence(first, rest, ["song", "voice"]); for (const [k, to] of Object.entries(this.stands(s.plan, SCENES[s.plan.scene]))) bar.desk(k, to, first, 1);
      bar.hush = { all: true, bass: true, edge: 400 }; says = this.sings ? "it makes room for the voice" : "it makes room for the song";
    } else {
      go({ heat: Math.max(0.8, hot), what: "hook", bars: 8, scene: often % 2 ? "run" : undefined });
      if (known.hook !== undefined) s.plan.from = known.hook * known.meter;
      // The hook is announced by its first moment, over and over, and then it is there.
      bar = on(s.plan, s.plan.from); if (first) { bar.silence(first, rest); const d = rest > 8 ? 2 : 1; for (let at = first; at < S; at += d) for (const lane of ["song", "voice"]) bar.lanes[lane].push({ at, len: d, from: s.plan.from }); this.rolled(bar, first, rest); } else { s.plan.i = 1; }
      for (const [k, to] of Object.entries(this.stands(s.plan, SCENES[s.plan.scene]))) bar.desk(k, to, first, 0);
      bar.hush = { all: true, bass: true, edge: 200 }; says = "back to the hook";
    }
    bar.heat = s.plan.heat;
    return [bar, says];
  }
  /** Pieces that get shorter and shorter, for so many steps. */
  windup(at, len) { const out = []; let t = at; while (t < at + len - 1e-6) { const left = at + len - t, d = Math.min(left, left > 8 ? 2 : left > 4 ? 1 : left > 2 ? 0.5 : 0.25); out.push({ at: t, len: d, src: at, g: 0.95 }); t += d; } return out; }
  /** A snare that comes from far away. */
  rolled(bar, at, len) { for (const { at: t } of this.windup(at, len)) bar.hit(t, "snare", 0.35 + (0.6 * (t - at)) / len, { kit: "break", gain: 0.8, semis: (4 * (t - at)) / len }); }
  /** The beginning of a sung line at or after a place, on a beat; the place itself if nobody sings soon. */
  lineNear(beat) { const l = (this.known.lines ?? []).find(([a, z]) => a > beat - 1 && z - a > 1.5) ?? (this.known.lines ?? []).find(([, z]) => z > beat + 2); return l ? Math.round(l[0] - 0.12) : Math.round(beat); }
  /** While it is held it tears, and every beat a little smaller. */
  torn(first) {
    const { s, luck, S, known } = this, plan = s.plan ?? (s.plan = { ...this.phrase(), S }), from = plan.from + (plan.i % plan.bars) * S * this.beat, bar = this.bench({ ...plan, pace: 1 }, 0, from), begin = s.tear === 0;
    this.laid(bar, { ...plan, scene: SCENES[plan.scene].beat === "break" ? plan.scene : "run", spec: plan.spec ?? this.spare(), lines: plan.lines ?? this.spareLines(), kit: plan.kit }, plan.i);
    if (bar.mixes.break === null && !bar.spec) bar.spec = this.spare();
    bar.hits = []; bar.settle();
    for (let at = first; at < S;) {
      const n = s.tear, len = Math.min(S - at, n < 4 ? 4 : luck.pick(2, 2, 4)), names = n < 2 ? ["stutter", "stagger", "back"] : n < 6 ? ["stutter", "stairs", "drill", "mirror", "zoom", "back"] : ["drill", "zoom", "crumbs", "twice", "stairs", "cellar", "drill"];
      const name = this.choose("move", names.filter((k) => MOVES[k].lens.includes(len)).map((k) => [k, 1]).concat([["back", 0.01]])); bar.lay(ALL, at, len, MOVES[name].does(at, len, luck)); bar.did.push(name);
      if (n % 4 === 0) bar.hit(at, "kick", 1, { kit: "gabber", gain: 0.8 });
      at += len; s.tear += len / 4;
    }
    const much = clamp(s.tear / 20, 0, 1); bar.desk("torn", 0.4 + 0.5 * much, first, S - first); bar.desk("songFloor", 90 + 500 * much, first, S - first);
    if (begin) { bar.desk("drums", -6, first, 0); bar.desk("song", 3, first, 0); bar.desk("voice", 3, first, 0); bar.desk("bass", -11, first, 0); bar.desk("songLid", 20000, first, 1); bar.desk("drumsFloor", 25, first, 0); bar.desk("lid", 20000, first, 0); bar.hush = { all: true, bass: true, edge: 160 }; }
    if (known.roots) { const low = 28.2 + ((((known.of("roots", bar.pos(first)) + s.semis - 28.2) % 12) + 12) % 12); bar.notes = [{ at: first, len: S - first, midi: Math.round(100 * (low + 12 * much)) / 100, vel: 0.8, kind: "rust", slide: !begin, open: 0.3 + 0.7 * much, drive: 0.5 + 0.5 * much }]; }
    plan.i++; bar.heat = clamp(0.75 + 0.3 * much, 0, 1);
    return [bar, begin ? "it tears" : much > 0.8 ? "there is nothing left to tear" : ""];
  }
  spare() { const { s } = this; if (!s.breaks?.length) s.breaks = [{ ...madeBreak(this.luck, (k, all) => this.choose(k, all), this.S, this.feet()), n: 0 }]; const { n, ...spec } = s.breaks.find((b) => b.steps === 2 * this.S) ?? s.breaks[0]; return spec; }
  spareLines() { const { hits } = this.spare(); return Object.fromEntries(["A", "B", "C"].map((x) => [x, [0, 1].map((bar) => line(this.luck, this.S, bar, hits, 0.3))])); }

  /** It has learnt more of the song. (What it had in mind for the next phrase it had in mind without knowing this.) */
  learns(known) { this.known = known; this.s.next = null; this.fits(); }
  /** Its places are counted from the first beat of the song's first bar: if that has turned out to be another one, they are moved. */
  fits() {
    const { s, known } = this, by = known.first - s.first;
    if (s.meter !== known.meter) Object.assign(s, { plan: null, next: null, answer: null, at: 0, visits: {}, breaks: [] });
    else if (by) for (const p of [s.plan, s.next]) if (p) p.from -= by;
    s.first = known.first; s.meter = known.meter;
  }
}
