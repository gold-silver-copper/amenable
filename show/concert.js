// A performance: the improviser (mind/), the stage he plays on (stage/), what he has played as a score (`bars`), and the tape that runs along. The tape is what is heard and what is
// saved. It runs ahead of whoever listens; so when he puts his hand on it, stage and improviser are taken back to the next beat he has not heard yet, and go on from there
// otherwise. What was played before that beat stays as it was, to the last sample.

import { RATE } from "../ears/file.js";
import { Mind } from "../mind/mind.js";
import { memento, stays } from "../stage/memento.js";
import { BLOCK, Stage } from "../stage/stage.js";

/** Frames on one reel of the tape; how long it rings on after the last bar; how long before a place one begins to play it, so that it rings, and how soon somebody's hand is answered at the soonest. */
const REEL = 1 << 16, RINGS = 3 * RATE, BEFORE = 3 * RATE, SOON = Math.round(0.15 * RATE), LATER = Math.round(0.6 * RATE);
/** How far ahead of whoever listens it is kept how everything was, for him to change it: it is much to keep. */
const KEPT = 8 * RATE;
const L = new Float32Array(BLOCK), R = new Float32Array(BLOCK);

export class Concert {
  /** `song` is `{ l, r }`; `known` what is known of it (ears/). With `marks` it can be taken back. */
  constructor(song, known, { seed = 1, seconds = null, marks = false } = {}) {
    this.mind = new Mind(known, { seed, seconds }); this.tapes = { song: stays({ l: song.l, r: song.r, g: 1 }) }; this.events = []; this.bars = []; this.reels = []; this.marks = marks ? [] : null;
    this.stage = new Stage(this.tapes, this.events); this.frames = null; this.ear = 0;
  }
  /** The voice and the drums of the song by themselves have come: `{ voice: { l, r }, drums: { l, r }, grain }`. */
  gets({ voice, drums, grain = 1 }) { this.tapes.voice = stays({ ...voice, g: grain }); this.tapes.drums = stays({ ...drums, g: grain }); }
  learns(known) { this.mind.learns(known); }

  /** How far the tape has come, and how far the score. */
  get head() { return this.stage.at; }
  get written() { const b = this.bars.at(-1); return b ? b.f + b.n : 0; }
  get over() { return this.frames !== null && this.head >= this.frames; }

  /** The next bar into the score; after the last one it rings on for a while. */
  write(first = 0) {
    const bar = this.mind.bar(first);
    this.bars.push(bar);
    for (const e of bar.events) this.events.push(e);
    if (this.mind.s.over) {
      const f = this.written, tail = { ...bar, i: bar.i + 1, f, n: RINGS, first: 0, rings: true, scene: "", heat: 0, says: "", did: [], before: this.mind.keep(), events: [{ f, t: "hush", all: true, bass: true, edge: 900 }], drawn: { song: [], voice: [], break: [], hits: [], bass: [] } };
      this.bars.push(tail); this.events.push(...tail.events); this.frames = f + RINGS;
    } else this.frames = null;
  }
  /** Plays on for a block. */
  block() {
    const { stage, marks } = this, { at } = stage;
    while (this.written < at + BLOCK && this.frames === null) this.write();
    if (marks && at < this.ear + KEPT) { const beat = this.beatFrom(at); if (beat !== null && beat < at + BLOCK && marks.at(-1)?.f !== beat) marks.push({ f: beat, at, back: memento(stage) }); }
    stage.run(L, R);
    const reel = (at / REEL) | 0, from = at % REEL, [l, r] = (this.reels[reel] ??= [new Int16Array(REEL), new Int16Array(REEL)]);
    for (let i = 0; i < BLOCK; i++) { l[from + i] = L[i] * 32767; r[from + i] = R[i] * 32767; }
  }
  /** The first beat at or after a frame, in bars that are written; or null. */
  beatFrom(frame) {
    for (let i = this.barAt(frame); i < this.bars.length; i++) {
      const b = this.bars[i], from = b.f - Math.round(b.first * b.step);
      if (b.rings) return null;
      for (let k = Math.ceil(b.first / 4) * 4; k < b.S; k += 4) { const f = from + Math.round(k * b.step); if (f >= b.f + b.n) break; if (f >= frame) return f; }
    }
    return null;
  }
  /** The bar that is played at a frame. */
  barAt(frame) { let [a, z] = [0, this.bars.length]; while (z - a > 1) { const m = (a + z) >> 1; if (this.bars[m].f <= frame) a = m; else z = m; } return a; }

  /** Somebody puts his hand on it while frame `heard` is heard. It is answered from the next beat there is time for: gives the frame from which the tape is another one, or null if it is over. */
  push(what, heard) {
    let mark = null;
    const soonest = heard + SOON;
    this.heard(heard);
    if (this.marks) for (; ;) { mark = this.marks.find((m) => m.f >= soonest); if (mark || this.head > soonest + 2 * RATE || this.over) break; this.block(); }
    // (Where it has been gone back to, nothing is kept of how it was: there it takes a little longer.)
    if (!mark || mark.f > soonest + RATE) { const f = this.beatFrom(heard + LATER); if (f === null) return null; this.takeBack(f, null); mark = { at: this.head, f }; } else this.takeBack(mark.f, mark);
    const { first } = this.torn;
    this.mind.push(what, first); this.write(first);
    return mark.at;
  }
  /** Goes on otherwise from the beginning of a bar. Gives the frame from which the tape is another one. */
  branch(i, salt = 1) {
    const { f } = this.bars[i];
    this.takeBack(f, null);
    const { s } = this.mind; s.luck = (s.luck ^ Math.imul(salt + i, 0x9e3779b1)) | 0; s.next = null; s.answer = null; if (s.plan) s.plan.i = s.plan.bars;
    this.write(this.torn.first);
    return this.head;
  }
  /** Takes the score, the improviser and the stage back to a beat. */
  takeBack(f, mark) {
    const { bars, mind } = this, i = this.barAt(f), bar = bars[i];
    if (bar.f === f) { mind.back(bar.before); bars.length = i; mind.s.bar = bar.i; this.torn = { first: bar.first }; }
    else {
      mind.back(bars[i + 1]?.before ?? mind.keep()); bars.length = i + 1; mind.s.bar = bar.i + 1;
      bars[i] = { ...bar, n: f - bar.f, events: bar.events.filter((e) => e.f < f) }; this.torn = { first: bar.first ? Math.round((f - bar.f) / bar.step + bar.first) : Math.round((f - bar.f) / bar.step) };
    }
    mind.s.f = f; this.frames = null;
    let n = this.events.length; while (n && this.events[n - 1].f >= f) n--;
    if (mark) { this.events.length = n; mark.back(); }
    else {
      // (Another stage: what was kept of the old one is of no use to it.)
      this.events.length = n; this.marks &&= [];
      const stage = (this.stage = new Stage(this.tapes, this.events)), to = Math.floor(f / BLOCK) * BLOCK, from = this.barAt(Math.max(0, f - BEFORE));
      stage.enters(bars.length ? Math.floor(bars[from].f / BLOCK) * BLOCK : 0);
      while (stage.at < to) stage.run(L, R);
    }
    if (mark) this.marks = this.marks.filter((m) => m.f < f || m === mark);
  }
  /** Forgets how it was before a frame, which has been heard. */
  heard(frame) { this.ear = frame; if (this.marks) while (this.marks.length && this.marks[0].f < frame) this.marks.shift(); }

  /** So much of the tape, from a frame on, as `{ l, r }` in numbers from -1 to 1. */
  read(from, n) {
    const l = new Float32Array(n), r = new Float32Array(n);
    for (let i = 0; i < n;) { const at = from + i, [x, y] = this.reels[(at / REEL) | 0], k = at % REEL, many = Math.min(n - i, REEL - k); for (let j = 0; j < many; j++) { l[i + j] = x[k + j] / 32767; r[i + j] = y[k + j] / 32767; } i += many; }
    return { l, r };
  }
  /** All of it as a WAV file, 16 bits. */
  file() {
    const n = Math.min(this.head, this.frames ?? this.head), v = new DataView(new ArrayBuffer(44 + 4 * n)), out = new Int16Array(v.buffer, 44), text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
    text(0, "RIFF"); v.setUint32(4, 36 + 4 * n, true); text(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, RATE, true); v.setUint32(28, 4 * RATE, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); text(36, "data"); v.setUint32(40, 4 * n, true);
    for (let i = 0; i < n; i++) { const [l, r] = this.reels[(i / REEL) | 0], k = i % REEL; out[2 * i] = l[k]; out[2 * i + 1] = r[k]; }
    return v.buffer;
  }
}
