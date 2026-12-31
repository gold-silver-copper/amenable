// One bar on the bench. There are three tapes on it, `song`, `voice` and `break`, each a row of cells that say what lies on which steps; a hand can cut into them; and strokes, bass notes
// and knobs beside. At the end it is written down as events for the stage, in frames.

import { RATE } from "../ears/file.js";

/** A cut in the song begins so many samples before the beat, so that the stroke on it is whole. */
const EARLY = 96;
const round = (x) => Math.round(x * 1000) / 1000;

export class Bar {
  /** `S` steps of `step` frames; `beat` song beats go by in one of them, and it begins at `from`. `pitch` is how many semitones the song is off. */
  constructor({ S, step, beat, from, pitch, known, mixes, gains, spec, tempo }) {
    Object.assign(this, { S, step, beat, from, pitch, known, mixes, gains, spec, tempo });
    this.lanes = { song: [], voice: [], break: [] }; this.home = null; this.hits = []; this.notes = []; this.knobs = []; this.mutes = []; this.did = [];
    /** Whether the song has holes of its own here, which a move may not fill; and how fast its own drummer goes, against how he was recorded. */
    this.gaps = false; this.natural = 1;
    /** How many semitones all of it is lower while it goes slowly. */
    this.fall = 0;
  }
  /** Where the song is at a step of this bar, if nobody touches it. */
  pos(k) { return this.from + k * this.beat; }
  /** Remembers how the tapes lie now: moves take from there, whatever other moves have done. */
  settle() { this.home = Object.fromEntries(Object.entries(this.lanes).map(([k, cells]) => [k, cells.map((c) => ({ ...c }))])); }
  /** What lies on a tape at a step, as the beginning of a cell; or nothing. */
  taken(lane, src) {
    const c = this.home[lane].find((x) => src >= x.at - 1e-6 && src < x.at + x.len - 1e-6);
    if (lane === "break") return c ? { src: c.src + (src - c.at) } : null;
    if (c?.sample !== undefined) return { sample: c.sample, semis: c.semis };
    return c || !this.gaps ? { from: this.pos(src), semis: this.fall } : null;
  }
  /** Cuts so many steps out of tapes. */
  clear(at, len, lanes = ["song", "voice", "break"]) {
    const end = at + len;
    for (const lane of lanes) this.lanes[lane] = this.lanes[lane].flatMap((c) => {
      const out = [], z = c.at + c.len;
      if (z <= at + 1e-6 || c.at >= end - 1e-6) return [c];
      if (c.at < at - 1e-6) out.push({ ...c, len: at - c.at });
      if (z > end + 1e-6) { const by = end - c.at, rest = { ...c, at: end, len: z - end }; if (c.src !== undefined) rest.src = c.src + by; else if (c.sample === undefined) rest.from = c.from + by * this.beat * (c.slow ?? 1); if (c.sample === undefined) out.push(rest); }
      return out;
    });
  }
  /** Lays pieces (moves.js) over so many steps of some tapes. */
  lay(lanes, at, len, pieces) {
    this.clear(at, len, lanes);
    for (const lane of lanes) for (const { src, semis = 0, ...p } of pieces) {
      if (p.at >= this.S - 1e-6) continue;
      // (What goes backwards begins at the end of what is there, and not at the beginning of what comes next.)
      const what = this.taken(lane, p.back ? src - 0.01 : src);
      if (p.back && what?.src !== undefined) what.src += 0.01;
      if (p.back && what?.from !== undefined) what.from += 0.01 * this.beat;
      if (what) this.lanes[lane].push({ ...what, ...p, len: Math.min(p.len, this.S - p.at), semis: (what.semis ?? 0) + semis });
    }
  }
  hit(at, hit, vel, more = {}) { if (at >= 0 && at < this.S) this.hits.push({ at, hit, vel, ...more }); }
  desk(knob, to, at = 0, len = 0) { this.knobs.push({ knob, to, at, len }); }
  /** Nobody plays anything here: neither tapes nor drums nor bass. `but` are the tapes that go on. */
  silence(at, len, but = []) { this.clear(at, len, ["song", "voice", "break"].filter((x) => !but.includes(x))); this.hits = this.hits.filter((h) => h.at < at - 1e-6 || h.at >= at + len - 1e-6); this.mutes.push([at, at + len]); }

  /** What of it happens from step `first` on, as events in frames from `f`, the frame its first step is on. */
  written(f, first = 0) {
    const { known, step, S, tempo, spec } = this, out = [], frame = (x) => f + Math.round(x * step), begins = frame(first);
    const put = (at, len, make) => { const a = Math.max(at, first), n = frame(Math.min(S, at + len)) - frame(a); if (at + len > first + 1e-6 && n > 24) make(a, a - at, n); };
    for (const { knob, to, at, len } of this.knobs) out.push({ f: Math.max(begins, frame(at)), t: "desk", knob, to: round(to), n: Math.round(len * step) });
    for (const lane of ["song", "voice"]) for (const c of this.lanes[lane]) put(c.at, c.len, (at, gone, n) => {
      const mix = this.mixes[lane], gain = round(this.gains[lane] * (c.g ?? 1)), rate = 2 ** ((this.pitch + (c.semis ?? 0)) / 12), slow = c.slow ?? 1, plain = (c.semis ?? 0) === this.fall, e = { f: frame(at), t: lane, n, mix, gain, into: 48, out: 96 };
      for (const k of ["gate", "crush", "room", "echo", "pan"]) if (c[k] !== undefined) e[k] = k === "gate" ? [Math.max(200, Math.round(c.gate[0] * step)), c.gate[1]] : c[k];
      if (c.sample !== undefined) { out.push({ ...e, from: Math.max(0, Math.round(c.sample + gone * step * rate)), rate }); return; }
      const a = c.from + (c.back ? -gone : gone) * this.beat * slow, from = known.at(a) - EARLY;
      if (c.back) { out.push({ ...e, from, rate: -rate, into: 160 }); return; }
      if (c.ends !== undefined) { out.push({ ...e, from, rate, ends: rate * c.ends, out: 600 }); return; }
      const beats = (n / step) * this.beat * slow, there = known.at(a + beats) - EARLY, own = (there - from) / n;
      // What goes on into the next bar does so without a seam.
      if (Math.abs(at + n / step - S) < 0.01 && plain) e.n += 48;
      if (Math.abs(Math.log2(own / rate)) < 0.014 && plain) out.push({ ...e, from, rate: own, n: e.n });
      else if (!plain || (n < 2.1 * step && slow === 1)) out.push({ ...e, from, rate });
      else { const many = Math.max(1, Math.ceil(beats * 2)), more = e.n / n; out.push({ ...e, rate, way: Array.from({ length: many + 1 }, (_, k) => Math.round(known.at(a + (beats * more * k) / many) - EARLY)) }); }
    });
    for (const c of this.lanes.break) put(c.at, c.len, (at, gone, n) => {
      const e = { f: frame(at), t: "break", n, gain: round(this.gains.break * (c.g ?? 1)) };
      for (const k of ["crush", "room", "echo", "pan"]) if (c[k] !== undefined) e[k] = c[k];
      if (this.mixes.break) {
        // The song's own drummer: he goes by his own beat.
        const a = this.pos(c.src) + (c.back ? -gone : gone) * this.beat, from = known.at(a) - EARLY, rate = c.semis ? 2 ** (c.semis / 12) * this.natural : this.natural;
        out.push({ ...e, t: "drums", mix: this.mixes.break, from, rate: c.back ? -rate : rate, into: 32, ...(c.ends !== undefined && { ends: rate * c.ends }) }); return;
      }
      const rate = (tempo / spec.bpm) * 2 ** ((c.semis ?? 0) / 12), own = (60 * RATE) / spec.bpm / 4, src = (((c.src + (c.back ? -gone : gone)) % spec.steps) + spec.steps) % spec.steps || (c.back ? spec.steps : 0);
      // (Read faster than it was played it is over sooner: what comes after on the tape is not let in.)
      out.push({ ...e, of: spec, at: round(src), rate: c.back ? -rate : rate, n: Math.max(60, Math.min(n, Math.floor((c.len * own) / rate))), ...(c.ends !== undefined && { ends: rate * c.ends }) });
    });
    for (const { at, hit, vel, kit, semis = 0, ...more } of this.hits) if (at >= first - 1e-6) out.push({ f: frame(at), t: "hit", kit, hit, vel: round(vel), rate: round(2 ** (semis / 12)), take: Math.round(at * 4) % 7, ...more, ...(more.len && { n: Math.round(more.len * step) }) });
    for (const { at, len, ...note } of this.notes) {
      // (Where nobody plays, the bass does not either.)
      let [a, z] = [Math.max(at, first), Math.min(S, at + len)];
      for (const [x, y] of this.mutes) { if (a >= x && a < y) a = y; else if (z > x && a < x) z = Math.min(z, x); }
      if (z - a > 0.2) out.push({ f: frame(a), t: "bass", n: frame(z) - frame(a), ...note });
    }
    return out.sort((x, y) => x.f - y.f || (x.t === "desk" ? -1 : 0) - (y.t === "desk" ? -1 : 0));
  }
  /** What a page draws of it: `[at, len, where in the song 0 to 1, how it is changed]` for the song and the voice, `[at, len, step of the break]`, `[at, stroke]`, `[at, len, note]`. */
  drawn(first = 0) {
    const { known } = this, all = known.frames, r = (x) => Math.round(x * 100) / 100, here = (c) => c.at + c.len > first, how = (c) => (c.back ? 1 : 0) + (c.semis > 0 ? 2 : c.semis < 0 ? 4 : 0) + (c.ends !== undefined || c.slow ? 8 : 0) + (c.gate || c.crush ? 16 : 0);
    const tape = (lane) => this.lanes[lane].filter(here).map((c) => [r(c.at), r(c.len), Math.round(((c.sample ?? known.at(c.from)) / all) * 1000) / 1000, how(c)]);
    return { song: tape("song"), voice: this.mixes.voice[1] ? tape("voice") : [], break: this.lanes.break.filter(here).map((c) => [r(c.at), r(c.len), r(c.src)]), hits: this.hits.filter((h) => h.at >= first).map((h) => [r(h.at), h.hit]), bass: this.notes.filter(here).map((n) => [r(n.at), r(n.len), Math.round(n.midi)]) };
  }
}
