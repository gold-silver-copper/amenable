// Where it is played. The stage is given what happens and when (`events`, in frames from the beginning, in order), and renders it a block at a time: cuts of the song on
// one bus and of its voice on another, breaks and strokes, one bass, a room, an echo, a worn tape, and a master. It knows nothing of music, and never looks ahead.
//
// An event is `{ f, t }` and by its kind (`t`): `song` a cut of the song (`mix`: how much of the whole of it, of its voice and of its drums), `voice` the same on the voice's bus,
// `break` a cut of a break, `hit` a stroke, `bass` a note, `desk` a knob on its way to somewhere, `hush` a hand on all that is being played.

import { Biquad, Room, Svf, clamp, db, keep, sine, soft } from "../players/dsp.js";
import { RATE } from "../ears/file.js";
import { Bass } from "./bass.js";
import { Cut } from "./cut.js";
import { pressed, stroke } from "./drums.js";
import { stays } from "./memento.js";

export const BLOCK = 128;
/** The highest a sample goes, before what lies between samples. */
const CEILING = db(-1.6);

/**
 * The knobs, and how each stands when nobody has touched it: how loud each bus is in dB, what is cut off it under (`floor`) and over (`lid`) so many Hz; how far the song gives way to the drums (`duck`); how
 * `worn` the tape is that the song is on; how much the drums are `torn`; how much room and echo there is, how many frames the echo waits and how much of it comes again; and a lid and a level for all.
 */
export const KNOBS = { song: 0, songFloor: 25, songLid: 20000, voice: 0, voiceFloor: 110, voiceLid: 20000, drums: 0, drumsFloor: 25, drumsLid: 20000, torn: 0.2, bass: 0, duck: 0.35, worn: 0.15, room: -8, echo: -10, waits: 14000, again: 0.4, lid: 20000, all: 0 };
const NAMES = Object.keys(KNOBS), HZ = new Set(NAMES.filter((k) => /Floor$|Lid$|^lid$/.test(k))), DB = new Set(["song", "voice", "drums", "bass", "room", "echo", "all"]);

/** A lid and a floor on both sides of a bus. (They are always worked: one that is only begun when it is wanted begins with a step.) */
class Doors {
  constructor() { this.lids = [0, 1].map(() => new Svf(RATE, 20000, 0.72)); this.floors = [0, 1].map(() => new Svf(RATE, 25, 0.72)); }
  run(L, R, floor, lid) {
    const [a, b] = this.lids, [c, d] = this.floors;
    a.set(lid, 0.72); b.set(lid, 0.72); c.set(floor, 0.72); d.set(floor, 0.72);
    for (let i = 0; i < BLOCK; i++) { c.run(a.run(L[i])); d.run(b.run(R[i])); L[i] = c.high; R[i] = d.high; }
  }
}

/** A tape that has been played too often: its speed strays, its top is gone, it is driven, it hisses, and here and there the coating is off. Unworn it only waits a little. */
const LONG = 2048;
class Tape {
  constructor() { this.l = new Float32Array(LONG); this.r = new Float32Array(LONG); this.at = 0; this.t = 0; this.a = this.b = 0; this.gone = 0; this.want = 0; this.s = 77; this.late = 40; }
  run(L, R, worn) {
    const { l, r } = this, strays = (t) => 60 + worn * (420 + 300 * sine(t * 0.6) + 110 * sine(t * 2.3 + 0.3) + 26 * sine(t * 7.5));
    const to = strays(this.t + BLOCK / RATE), step = (to - this.late) / BLOCK, open = 1 - Math.exp((-2 * Math.PI * (19000 - 14500 * worn)) / RATE), push = 1 + 1.6 * worn, back = 1 / (1 + 0.75 * worn), much = Math.min(1, 12 * worn);
    // (A place where it is off comes about once in two seconds, when all is worn.)
    if (this.want) { if ((this.want -= BLOCK) < 0) this.want = 0; } else { this.s = (Math.imul(this.s, 1103515245) + 12345) >>> 0; if ((this.s >>> 8) % 100000 < 400 * worn * worn) this.want = 700 + ((this.s >>> 9) % 2400); }
    let { at, late, a, b, gone, s } = this;
    for (let i = 0; i < BLOCK; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const z = (s / 4294967296 - 0.5) * 0.004 * worn * worn;
      l[at] = L[i]; r[at] = R[i];
      const p = at - late + LONG, k = p | 0, t = p - k, i0 = k & (LONG - 1), i1 = (k + 1) & (LONG - 1), x = l[i0] + (l[i1] - l[i0]) * t, y = r[i0] + (r[i1] - r[i0]) * t;
      late += step; at = (at + 1) & (LONG - 1);
      gone += ((this.want ? 0.75 : 0) - gone) * 0.004;
      a += (soft(x * push + z) * back - a) * open * (1 - 0.8 * gone); b += (soft(y * push - z) * back - b) * open * (1 - 0.8 * gone);
      const g = 1 - 0.55 * gone;
      L[i] = x + (a * g - x) * much; R[i] = y + (b * g - y) * much;
    }
    this.at = at; this.late = to; this.a = a; this.b = b; this.gone = gone; this.s = s; this.t += BLOCK / RATE;
  }
}

/** An echo from side to side whose waiting can be changed: then it slides, as a machine's does. */
const FAR = 36000;
class Echo {
  constructor() { this.l = new Float32Array(FAR); this.r = new Float32Array(FAR); this.at = 0; this.late = KNOBS.waits; this.a = this.b = this.c = this.d = 0; }
  run(inL, inR, L, R, waits, again, gain) {
    const { l, r } = this, want = clamp(waits, 400, FAR - 8);
    let { at, late, a, b, c, d } = this;
    for (let i = 0; i < BLOCK; i++) {
      late += (want - late) * 0.0002;
      let p = at - late; if (p < 0) p += FAR;
      const k = p | 0, t = p - k, j = k + 1 === FAR ? 0 : k + 1, x = l[k] + (l[j] - l[k]) * t, y = r[k] + (r[j] - r[k]) * t;
      a += (x - a) * 0.38; b += (y - b) * 0.38; c += (a - c) * 0.02; d += (b - d) * 0.02;
      l[at] = soft((inL[i] + inR[i]) * 0.55 + (b - d) * again) + 1e-18; r[at] = (a - c) * 0.92;
      if (++at === FAR) at = 0;
      L[i] += (a - c) * gain; R[i] += (b - d) * gain;
    }
    this.at = at; this.late = late; this.a = a; this.b = b; this.c = c; this.d = d;
  }
}

/** What a master does to the whole (Muzyka's): a glue, a soft edge, and a limiter that looks 3 ms ahead. */
class Master {
  constructor() {
    this.floor = new Biquad(RATE, "high", 120, Math.SQRT1_2); this.lows = [new Svf(RATE, 26), new Svf(RATE, 26)]; this.level = 0; this.limit = 1; this.held = 0; this.now = 1;
    this.ahead = Math.round(0.003 * RATE); this.l = new Float32Array(this.ahead); this.r = new Float32Array(this.ahead); this.at = 0; this.past = new Float64Array(8);
  }
  between(x, at) { const p = this.past, y = Math.abs(0.5625 * (p[at + 1] + p[at + 2]) - 0.0625 * (p[at] + x)) * 1.03; p[at] = p[at + 1]; p[at + 1] = p[at + 2]; p[at + 2] = x; return y; }
  run(L, R, gain, by) {
    const { lows: [hl, hr], l, r, ahead } = this, rise = keep(0.014, RATE), fall = keep(0.15, RATE), back = keep(0.07, RATE), ease = keep(0.0007, RATE);
    for (let i = 0; i < BLOCK; i++, gain += by) {
      const mid = (L[i] + R[i]) * 0.5 * gain, side = this.floor.run((L[i] - R[i]) * 0.5 * gain);
      hl.run(mid + side); hr.run(mid - side);
      const x = Math.max(Math.abs(hl.high), Math.abs(hr.high));
      this.level = x + (this.level - x) * (x > this.level ? rise : fall);
      const glue = this.level > 0.4 ? (this.level / 0.4) ** -0.3 : 1, a = 1.25 * soft(hl.high * glue * 0.95), b = 1.25 * soft(hr.high * glue * 0.95);
      const high = Math.max(Math.abs(a), Math.abs(b), this.between(a, 0), this.between(b, 4)), want = high > CEILING ? CEILING / high : 1;
      if (want < this.limit) { this.limit = want; this.held = ahead; } else if (this.held > 0) this.held--; else this.limit = 1 + (this.limit - 1) * back;
      this.now = this.limit + (this.now - this.limit) * ease;
      const { at } = this, y = l[at], z = r[at];
      l[at] = a; r[at] = b; this.at = at + 1 === ahead ? 0 : at + 1;
      L[i] = clamp(y * this.now, -CEILING, CEILING); R[i] = clamp(z * this.now, -CEILING, CEILING);
    }
  }
}

const BUSES = ["song", "voice", "drums", "bass", "room", "echo", "wet"];
export class Stage {
  /** `tapes` gives the recordings: `song`, and `voice` and `drums` once there are any, each `{ l, r, g }`. It is looked at when a cut begins. `events` is the list it plays from. */
  constructor(tapes, events, at = 0) {
    this.tapes = stays(tapes); this.events = stays(events); this.next = 0; this.at = at; this.cuts = [];
    this.knobs = Float64Array.from(NAMES, (k) => (HZ.has(k) ? Math.log2(KNOBS[k]) : KNOBS[k])); this.goals = this.knobs.slice(); this.steps = new Float64Array(NAMES.length); this.left = new Int32Array(NAMES.length);
    this.bass = new Bass(); this.room = new Room(RATE, 2.4, 0.45, 1.1); this.echo = new Echo(); this.tape = new Tape(); this.master = new Master();
    this.songDoors = new Doors(); this.voiceDoors = new Doors(); this.drumsDoors = new Doors(); this.allDoors = new Doors();
    this.away = this.kick = this.hard = 0;
    /** What each bus was at when the last block ended: from there a knob goes on evenly. */
    this.gains = null;
    // (What is filled anew with each block need not be remembered.)
    this.b = stays(Object.fromEntries(BUSES.map((k) => [k, [new Float32Array(BLOCK), new Float32Array(BLOCK)]])));
    /** How loud each bus is, added up, for whoever measures. */
    this.meters = stays({ song: 0, voice: 0, drums: 0, bass: 0, wet: 0, n: 0 });
  }
  knob(name) { const x = this.knobs[NAMES.indexOf(name)]; return HZ.has(name) ? 2 ** x : DB.has(name) ? (x <= -60 ? 0 : db(x)) : x; }

  begin(e, wait) {
    const { cuts, tapes } = this;
    if (e.t === "desk") { const k = NAMES.indexOf(e.knob), to = HZ.has(e.knob) ? Math.log2(clamp(e.to, 20, 20000)) : e.to, n = Math.max(2, Math.round((e.n ?? 0) / BLOCK)); this.goals[k] = to; this.left[k] = n; this.steps[k] = (to - this.knobs[k]) / n; return; }
    if (e.t === "bass") { this.bass.note(e); return; }
    if (e.t === "hush") { for (const c of cuts) if (e.all || c.bus === "song" || c.bus === "voice" || c.long) c.stop(wait, e.edge ?? 160); if (e.bass) this.bass.left = Math.min(this.bass.left, wait); return; }
    if (e.t === "hit") {
      const s = stroke(e.kit, e.hit, e.vel, e.take ?? 0), rate = e.rate ?? 1;
      if (s.group) for (const c of cuts) if (c.group === s.group) c.stop(wait, Math.round(s.stops * RATE));
      cuts.push(new Cut(stays([stays({ l: s.l, r: s.r, g: 1 })]), { wait, from: e.back ? Math.min(s.l.length - 4, Math.round(e.n * rate)) : 0, rate: e.back ? -rate : rate, n: e.back ? Math.min(e.n, Math.floor((s.l.length - 4) / rate)) : e.n ?? Math.floor((s.l.length - 4) / rate), into: e.back ? 200 : 0, out: e.n ? 240 : 64, gain: s.gain * (e.gain ?? 1), pan: s.side + (e.pan ?? 0), room: (e.room ?? 0), echo: e.echo ?? 0, bus: "drums", group: s.group }));
      if (e.hit === "kick") this.hard = Math.max(this.hard, e.vel);
      return;
    }
    if (e.t === "break") {
      const b = pressed(e.of), c = new Cut(stays([stays({ l: b.l, r: b.r, g: 1 })]), { ...e, from: Math.round(e.at * b.step), rate: e.rate, ends: e.ends ?? e.rate, wait, into: e.rate < 0 ? 96 : 24, out: e.out ?? 160, bus: "drums" });
      c.long = true; cuts.push(c); return;
    }
    const mix = ["song", "voice", "drums"].flatMap((name, i) => (e.mix[i] && tapes[name] ? [stays({ l: tapes[name].l, r: tapes[name].r, g: tapes[name].g * e.mix[i] })] : []));
    if (mix.length) cuts.push(new Cut(stays(mix), { ...e, wait, bus: e.t }));
  }

  /** Begins at `at` as if all before it had been played: the knobs stand where they were put. (What rings on from before is not there: so one begins some seconds early.) */
  enters(at) {
    this.at = at;
    for (let e; (e = this.events[this.next]) && e.f < at; this.next++) if (e.t === "desk") { const k = NAMES.indexOf(e.knob); this.knobs[k] = this.goals[k] = HZ.has(e.knob) ? Math.log2(clamp(e.to, 20, 20000)) : e.to; }
  }
  /** The next block, into `L` and `R`. */
  run(L, R) {
    const { events, b, cuts, at, knobs, goals, steps, left } = this;
    for (const k of BUSES) { b[k][0].fill(0); b[k][1].fill(0); }
    let from = 0;
    for (let e; (e = events[this.next]) && e.f < at + BLOCK; this.next++) {
      const wait = Math.max(0, e.f - at);
      if (e.t === "bass" || e.t === "hush") { if (wait > from) { this.bass.run(...b.bass, from, wait); from = wait; } }
      this.begin(e, wait);
    }
    if (from < BLOCK) this.bass.run(...b.bass, from, BLOCK);
    for (let k = 0; k < left.length; k++) if (left[k] && --left[k]) knobs[k] += steps[k]; else knobs[k] = goals[k];
    const [rl, rr] = b.room, [el, er] = b.echo;
    let more = 0;
    for (const c of cuts) if (c.run(...b[c.bus], rl, rr, el, er, BLOCK)) cuts[more++] = c;
    cuts.length = more;
    const worn = this.knob("worn"), [sl, sr] = b.song, [vl, vr] = b.voice, [dl, dr] = b.drums, [bl, br] = b.bass, [wl, wr] = b.wet;
    this.tape.run(sl, sr, worn);
    this.songDoors.run(sl, sr, this.knob("songFloor"), this.knob("songLid")); this.voiceDoors.run(vl, vr, this.knob("voiceFloor"), this.knob("voiceLid")); this.drumsDoors.run(dl, dr, this.knob("drumsFloor"), this.knob("drumsLid"));
    const now = Float64Array.of(this.knob("song"), this.knob("voice"), this.knob("drums"), this.knob("bass"), this.knob("room"), this.knob("all"), this.knob("duck")), was = this.gains ?? now, by = now.map((x, i) => (x - was[i]) / BLOCK), down = keep(0.0025, RATE), up = keep(0.09, RATE), torn = this.knob("torn"), push = 1 + 3.5 * torn, tame = 1 / (1 + 1.1 * torn), m = this.meters;
    this.gains = now;
    let { away, kick } = this;
    let { hard } = this;
    const lets = keep(0.055, RATE);
    let [ms, mv, md, mb] = [0, 0, 0, 0];
    for (let i = 0; i < BLOCK; i++) {
      const duck = was[6] + by[6] * i, drums = was[2] + by[2] * i, x = soft(dl[i] * drums * push) * tame, y = soft(dr[i] * drums * push) * tame, hit = Math.min(1, Math.abs(x) + Math.abs(y));
      away = hit + (away - hit) * (hit > away ? down : up); hard *= lets; kick = hard > kick ? kick + (hard - kick) * 0.014 : hard;
      const g = (was[0] + by[0] * i) * (1 - duck * away), h = (was[1] + by[1] * i) * (1 - 0.3 * duck * away), k = (was[3] + by[3] * i) * (1 - 0.8 * kick), a = sl[i] * g, c = sr[i] * g, p = vl[i] * h, q = vr[i] * h;
      rl[i] = rl[i] * 0.5 + (a + p) * 0.25 + x * 0.06; rr[i] = rr[i] * 0.5 + (c + q) * 0.25 + y * 0.06;
      ms += a * a + c * c; mv += p * p + q * q; md += x * x + y * y; mb += 2 * (bl[i] * k) ** 2;
      L[i] = a + p + x + bl[i] * k; R[i] = c + q + y + br[i] * k;
    }
    this.away = away; this.kick = kick; this.hard = hard < 1e-5 ? 0 : hard;
    m.song += ms; m.voice += mv; m.drums += md; m.bass += mb; m.n += 2 * BLOCK;
    this.echo.run(el, er, wl, wr, this.knob("waits"), this.knob("again"), this.knob("echo"));
    for (let i = 0; i < BLOCK; i++) { rl[i] += wl[i] * 0.3; rr[i] += wr[i] * 0.3; }
    el.fill(0); er.fill(0); this.room.run(rl, rr, el, er, 0, BLOCK);
    for (let i = 0; i < BLOCK; i++) { const wet = was[4] + by[4] * i; L[i] += wl[i] + el[i] * wet; R[i] += wr[i] + er[i] * wet; }
    this.allDoors.run(L, R, 25, this.knob("lid"));
    this.master.run(L, R, was[5], by[5]);
    this.at = at + BLOCK;
  }
}
