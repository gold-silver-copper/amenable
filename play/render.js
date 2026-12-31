// Plays a score: a block at a time, each player on a strip of his own, then the rooms, then the last machine, which makes it loud. What is heard on the page, what is saved and
// what the critic listens to are made here and nowhere else.

import { RATE } from "../song/file.js";
import { Biquad, Echo, Noise, Room, Svf, clamp, db, keep, sine, soft } from "../sound/dsp.js";
import { reese, sub808 } from "../sound/bass.js";
import { Band } from "../sound/drums.js";
import { Playing } from "../sound/tape.js";
import { record } from "./record.js";

const BLOCK = 240;
/** How loud each is where it is loud, before the last machine: voice and band against what is loud in the song, a bass while it sounds. */
const LEVEL = { voice: 0.17, band: 0.15, own: 0.12, low: 0.15 };
/** How loud a drop is at last (LUFS, nearly), and the highest a sample may be. */
const DROP = -9, CEILING = 0.93;
/** What the weight of a remix adds, in dB. */
const WEIGHTS = { even: {}, drums: { drums: 2, band: -1 }, song: { voice: 1.5, band: 2 }, bass: { low: 2.2, band: -1 } };

// ---- Basses ----
const BASSES = {
  808: () => sub808({ drive: 1.7, ring: 1.8 }), torn: () => sub808({ drive: 5, ring: 2.6, grit: 1.9 }), reese: () => reese({ open: 620, sub: 0.75 }), rust: () => reese({ detune: 0.013, open: 1700, drive: 5, sub: 0.6 }),
};
/** What each goes through after that: grit is not in the oscillator, it is in what it is played through. */
const GRIT = { 808: (x) => x, torn: (x) => soft(1.5 * x + 0.25 * sine(1.3 * x + 8)) * 0.8, reese: (x) => soft(1.2 * x), rust: (x) => { const y = soft(1.8 * x); return y + 0.35 * (sine(0.45 * y + 8) - y); }, own: (x) => soft(2.6 * x) };
const louder = new Map();
/** How much a bass has to be turned up so that all are as loud. */
function gainOf(sound) {
  if (sound === "own") return 1;
  if (!louder.has(sound)) {
    const it = BASSES[sound]().make({ rate: RATE, bpm: 170 }), l = new Float32Array(16800), r = new Float32Array(16800);
    it.note({ f: 0, n: 16800, midi: 33, vel: 1, heat: 0.9 }); it.run(l, r, 0, 16800);
    let e = 0; for (let i = 2400; i < 16800; i++) e += GRIT[sound](l[i]) ** 2;
    louder.set(sound, LEVEL.low / Math.sqrt(e / 14400 || 1));
  }
  return louder.get(sound);
}

/** A tape that has been about: its motor strays, its top is gone, and where the coating has come off it is not there for a moment. (With nothing worn it is what it was, a millisecond later.) */
class Worn {
  constructor() { this.l = new Float32Array(4096); this.r = new Float32Array(4096); this.at = 0; this.t = 0; this.tops = [new Svf(RATE), new Svf(RATE)]; this.hiss = new Noise(77); this.gone = 0; this.lost = 0; this.much = 0; }
  run(L, R, n, worn) {
    const { l, r, tops, hiss } = this;
    this.much += (worn - this.much) * 0.05;
    const w = this.much; tops[0].set(19000 - 11500 * Math.min(1, w), 0.65); tops[1].match(tops[0]);
    if (w > 0.2 && 0.5 + 0.5 * hiss.next() < 0.006 * w) this.gone = 0.35 + 0.5 * Math.abs(hiss.next());
    this.gone *= 0.86;
    for (let i = 0; i < n; i++, this.t++) {
      l[this.at] = L[i]; r[this.at] = R[i];
      const t = this.t / RATE, d = 64 + w * (26 * (1 + sine(0.63 * t)) + 7 * (1 + sine(2.3 * t + 0.3)) + 1.2 * (1 + sine(7.6 * t))), p = this.at - d + 4096, k = p | 0, f = p - k, a = k & 4095, b = (k + 1) & 4095;
      this.lost += (this.gone - this.lost) * 0.004;
      const g = 1 - this.lost, z = w * 0.0011 * hiss.next();
      let [x, y] = [l[a] + (l[b] - l[a]) * f, r[a] + (r[b] - r[a]) * f];
      if (w > 0.02) { x = tops[0].run(x + z) * g; y = tops[1].run(y + z) * g; }
      L[i] = x; R[i] = y;
      this.at = (this.at + 1) & 4095;
    }
  }
}
const pair = (n) => [new Float32Array(n), new Float32Array(n)];

/**
 * A score as sound, from one sixteenth to another: `{ l, r, meters }`. `meters` says of each lane how loud it is in each sixteenth, before the last machine. `tell(0..1)` hears how far it is.
 */
export function* playing(score, heard, cloth, [from, to] = [0, score.long]) {
  const { step } = score.pace, start = Math.round(from * step), frames = Math.round(to * step) - start, [outL, outR] = pair(frames), weigh = WEIGHTS[score.weight], worn = { clean: 0, worn: 1, copy: 2 }[score.wear];
  const f = (x) => Math.round(x * step) - start, song = { voice: LEVEL.voice / heard.loudVoice, band: LEVEL.band / heard.loud, own: LEVEL.own / heard.loud };
  // (A singer who is hardly there is not made louder than the band he is in.)
  song.voice = Math.min(song.voice, 2.2 * song.band);

  // ---- Who begins what, and when ----
  const lanes = Object.fromEntries(["voice", "thrown", "band", "own", "one", "two", "thin", "under"].map((k) => [k, { on: [], out: pair(BLOCK) }])), starts = [], tapes = {};
  const later = (at, go) => { if (at < frames) starts.push([Math.max(0, at), go]); };
  const ring = (who) => (tapes[who] ??= record(score.tapes[who], step, score.n, worn));
  for (const cut of score.cuts) {
    if (cut.at >= to || cut.at + cut.len <= from) continue;
    let c = cut;
    if (c.at < from) { if (c.done) continue; c = { ...c, at: from, src: c.src + from - c.at, len: c.len - (from - c.at) }; }
    const a = f(c.at), long = f(c.at + c.len) - a, sung = c.who in song;
    later(a, () => {
      const rate = (c.rate ?? 1) * 2 ** ((c.semis ?? 0) / 12), edge = sung ? Math.min(260, long >> 1) : Math.min(110, long >> 1), n = Math.min(long + edge, f(to)), need = Math.ceil(n * rate) + 8;
      let src = Math.round(c.src * step), sides;
      if (sung) {
        // (A syllable that is cut out is cut where it begins, and begins on the beat.)
        if (c.who === "voice" && c.done && c.done !== "gate" && c.done !== "back") { const own = cloth.start(((src % cloth.all) + cloth.all) % cloth.all, 0.03 * RATE, 0.075 * RATE); if (own !== null) src = Math.round(own) - 150; }
        sides = cloth.read(c.who, src, need);
      } else {
        const [l, r] = ring(c.who), size = 2 * score.n * step; sides = pair(need);
        for (let i = 0; i < need; i++) { const k = (src + i) % size; sides[0][i] = l[k]; sides[1][i] = r[k]; }
      }
      const lane = lanes[c.thin ? "thin" : c.who];
      const p = new Playing(sides, { at: c.rev ? need - 4 : 1, step: c.rev ? -rate : rate, gain: c.vel * (sung ? song[c.who] : 1), side: c.side ?? 0, frames: n, into: sung ? Math.min(150, long >> 2) : 40, edge, strikes: !sung && !c.rev, crush: c.crush ? 7 : 1, goes: c.stop ? (i) => i - (i * i) / (2.04 * n) : null });
      lane.on.push(p);
      if (c.thrown && c.who === "voice") lanes.thrown.on.push(new Playing(sides, { at: c.rev ? need - 4 : 1, step: c.rev ? -rate : rate, gain: c.vel * song.voice, frames: n, into: 150, edge }));
    });
  }
  const bands = new Map();
  for (const e of score.strokes) if (e.at >= from && e.at < to) { if (!bands.has(e.kit)) bands.set(e.kit, { band: new Band(e.kit, RATE), events: [], out: pair(BLOCK), next: 0 }); bands.get(e.kit).events.push({ ...e, f: f(e.at), n: Math.round((e.len ?? 2) * step) }); }
  const lows = new Map();
  for (const b of score.basses) if (b.at >= from && b.at < to) {
    if (b.sound === "own") { later(f(b.at), () => { const n = Math.round(b.len * step), sides = cloth.read("band", Math.round(b.src * step), n + 300); lanes.under.on.push(new Playing(sides, { at: 1, step: 1, gain: b.vel * song.band * 2.4, frames: n, into: 200, edge: 260 })); }); continue; }
    if (!lows.has(b.sound)) lows.set(b.sound, { it: BASSES[b.sound]().make({ rate: RATE, bpm: score.pace.tempo }), events: [], out: pair(BLOCK), next: 0, gain: gainOf(b.sound), grit: GRIT[b.sound], tops: [new Biquad(RATE, "low", 7500, 0.6), new Biquad(RATE, "low", 7500, 0.6)] });
    lows.get(b.sound).events.push({ f: f(b.at), n: Math.max(200, Math.round(b.len * step) - 60), midi: b.midi, vel: b.vel, heat: 0.85, slide: b.slide, bend: b.bend });
  }
  starts.sort((a, b) => a[0] - b[0]);

  // ---- The strips ----
  const both = (make) => [make(), make()], floorV = both(() => new Biquad(RATE, "high", 135, 0.7)), airV = both(() => new Biquad(RATE, "peak", 3400, 0.8, 2.5)), cutB = both(() => new Svf(RATE, 30)), shutB = both(() => new Svf(RATE, 20000)), shutT = both(() => new Svf(RATE, 20000)), thin = both(() => new Biquad(RATE, "high", 420, 0.7)), under = both(() => new Biquad(RATE, "low", 170, 0.8)), under2 = both(() => new Biquad(RATE, "high", 38, 0.7));
  const wearB = new Worn(), hall = new Room(RATE, 2.6, 0.42, 1.15), dub = new Echo(RATE, (3 * step) / RATE, 0.46), [sendL, sendR] = pair(BLOCK), [echoL, echoR] = pair(BLOCK), [dL, dR] = pair(BLOCK), kickLow = new Svf(RATE, 120);
  const now = { voice: 0, band: 0, tape: 0, tops: 0, low: 0, own: 0, room: 0, echo: 0, out: 1 };
  const sixteenths = Math.ceil(to - from), meters = Object.fromEntries(["voice", "band", "drums", "low"].map((k) => [k, new Float32Array(sixteenths)]));
  let [scene, next, pressed, sings, ducked] = [0, 0, 0, 0, 0], first = true;
  const [quick, slow, vUp, vDown] = [1 - keep(0.0015, RATE), 1 - keep(0.085, RATE), 1 - keep(0.004, RATE), 1 - keep(0.14, RATE)];
  const louderBy = (what, x) => (x <= -50 ? 0 : db(x + (weigh[what] ?? 0)));

  for (let at = 0; at < frames; at += BLOCK) {
    const n = Math.min(BLOCK, frames - at), end = at + n, place = (at + start) / step;
    while (scene + 1 < score.scenes.length && score.scenes[scene + 1].at <= place + 0.02) scene++;
    const s = score.scenes[scene], m = s.mix, x = clamp((place - s.at) / (s.bars * score.n), 0, 1), between = ([a, b]) => a * (b / a) ** x;
    const want = { voice: louderBy("voice", m.voice), band: louderBy("band", m.band), tape: louderBy("drums", m.tape), tops: louderBy("drums", m.tops), low: louderBy("low", m.low), own: louderBy("", m.own), room: db(m.room), echo: db(m.echo), out: m.out ? 1 - x ** 2 : 1 };
    for (const k in now) now[k] = first ? want[k] : now[k] + (want[k] - now[k]) * (k === "out" ? 1 : 0.55);
    first = false;
    for (const k in lanes) { lanes[k].out[0].fill(0); lanes[k].out[1].fill(0); }
    // Each begins on his sample.
    const run = (a, b) => { if (b > a) for (const k in lanes) { const { on, out } = lanes[k]; let more = 0; for (const p of on) if (p.run(out[0], out[1], a, b)) on[more++] = p; on.length = more; } };
    let done = 0;
    while (next < starts.length && starts[next][0] < end) { const a = starts[next][0] - at; run(done, a); done = Math.max(done, a); starts[next++][1](); }
    run(done, n);
    for (const b of bands.values()) { b.out[0].fill(0); b.out[1].fill(0); let d = 0; while (b.next < b.events.length && b.events[b.next].f < end) { const e = b.events[b.next++], a = Math.max(0, e.f - at); b.band.run(b.out[0], b.out[1], d, a); d = a; b.band.note(e); } b.band.run(b.out[0], b.out[1], d, n); }
    for (const b of lows.values()) { b.out[0].fill(0); b.out[1].fill(0); let d = 0; while (b.next < b.events.length && b.events[b.next].f < end) { const e = b.events[b.next++], a = Math.max(0, e.f - at); b.it.run(b.out[0], b.out[1], d, a); d = a; b.it.note(e); } b.it.run(b.out[0], b.out[1], d, n); }

    // ---- Drums ----
    const one = lanes.one.out, two = lanes.two.out, light = lanes.thin.out;
    shutT[0].set(between(m.tapeShut), 0.8); shutT[1].match(shutT[0]);
    const shuts = m.tapeShut[0] < 19000 || m.tapeShut[1] < 19000;
    for (let i = 0; i < n; i++) {
      let u = (one[0][i] + two[0][i] + thin[0].run(light[0][i])) * now.tape, v = (one[1][i] + two[1][i] + thin[1].run(light[1][i])) * now.tape;
      const a = shutT[0].run(u), b = shutT[1].run(v);
      if (shuts) { u = a; v = b; }
      dL[i] = u; dR[i] = v;
    }
    for (const b of bands.values()) for (let i = 0; i < n; i++) { dL[i] += b.out[0][i] * now.tops * 0.75; dR[i] += b.out[1][i] * now.tops * 0.75; }
    // ---- The song ----
    const [vl, vr] = lanes.voice.out, [bl, br] = lanes.band.out, [tl, tr] = lanes.thrown.out, [ol, or] = lanes.own.out, [ul, ur] = lanes.under.out;
    wearB.run(bl, br, n, Math.min(1.6, m.wear * [0.6, 1, 1.5][worn] + (m.drop ? 0.14 * worn : 0)));
    cutB[0].set(m.cut, 0.75); cutB[1].match(cutB[0]); shutB[0].set(between(m.shut), 0.9); shutB[1].match(shutB[0]);
    const shutsB = m.shut[0] < 19000 || m.shut[1] < 19000;
    const power = { voice: 0, band: 0, drums: 0, low: 0 };
    for (let i = 0; i < n; i++) {
      // Whoever sings is held at one distance, as with a hand on the fader.
      let u = airV[0].run(floorV[0].run(vl[i])), v = airV[1].run(floorV[1].run(vr[i]));
      const loud = Math.max(Math.abs(u), Math.abs(v)); sings += (loud - sings) * (loud > sings ? vUp : vDown);
      const held = 1.25 / (1 + 2.1 * sings) * now.voice; u *= held; v *= held;
      const hit = Math.abs(kickLow.run(0.5 * (dL[i] + dR[i]))); pressed += (hit - pressed) * (hit > pressed ? quick : slow);
      ducked = 1 / (1 + 5 * pressed);
      cutB[0].run(bl[i]); cutB[1].run(br[i]);
      let p = cutB[0].high, q = cutB[1].high; const c = shutB[0].run(p), d = shutB[1].run(q); if (shutsB) { p = c; q = d; }
      const under_ = now.band * (0.45 + 0.55 * ducked) / (1 + 1.1 * Math.min(0.5, sings)); p *= under_; q *= under_;
      let low = 0, lowR = 0;
      for (const b of lows.values()) { low += b.tops[0].run(b.grit(b.out[0][i])) * b.gain; lowR += b.tops[1].run(b.grit(b.out[1][i])) * b.gain; }
      const own = GRIT.own(under2[0].run(under[0].run(0.5 * (ul[i] + ur[i])))) * 0.42; low = (low + own) * now.low * ducked; lowR = (lowR + own) * now.low * ducked;
      sendL[i] = u * now.room + p * now.room * 0.35 + 0.02 * dL[i]; sendR[i] = v * now.room + q * now.room * 0.35 + 0.02 * dR[i];
      echoL[i] = u * now.echo + 0.5 * tl[i]; echoR[i] = v * now.echo + 0.5 * tr[i];
      // The drums go into something that has had enough, and come out nearer.
      const x_ = soft(1.5 * dL[i]) * 0.86, y_ = soft(1.5 * dR[i]) * 0.86;
      power.voice += u * u + v * v; power.band += p * p + q * q; power.drums += x_ * x_ + y_ * y_; power.low += low * low + lowR * lowR;
      outL[at + i] = u + p + low + x_ + ol[i] * now.own; outR[at + i] = v + q + lowR + y_ + or[i] * now.own;
    }
    const slot = Math.min(sixteenths - 1, Math.floor(at / step)); for (const k in power) meters[k][slot] += power[k] / (2 * step);
    const [wl, wr] = [outL.subarray(at, end), outR.subarray(at, end)];
    dub.run(echoL, echoR, wl, wr, 0, n); hall.run(sendL, sendR, wl, wr, 0, n);
    if (now.out < 1) for (let i = 0; i < n; i++) { wl[i] *= now.out; wr[i] *= now.out; }
    if (at % (BLOCK * 80) === 0) yield at / frames;
  }
  for (const k in meters) meters[k] = meters[k].map(Math.sqrt);
  const drops = score.scenes.filter((s) => s.mix.drop && s.at < to && s.at + s.bars * score.n > from).map((s) => [Math.max(0, f(s.at)), Math.min(frames, f(s.at + s.bars * score.n))]);
  finished(outL, outR, drops.length ? drops : [[0, frames]]);
  return { l: outL, r: outR, meters };
}

/** How loud it is to an ear, in LUFS nearly: the louder half of its half seconds, in these spans. */
export function loudnessOf(l, r, spans = [[0, l.length]]) {
  const powers = [], half = RATE / 2;
  for (const [a, b] of spans) {
    const ears = [0, 1].map(() => [new Biquad(RATE, "high", 45, 0.5), new Biquad(RATE, "shelf", 1700, 0.7, 4)]);
    for (let k = a; k < b; k += half) { let e = 0; const to = Math.min(b, k + half); for (let i = k; i < to; i++) { const x = ears[0][1].run(ears[0][0].run(l[i])), y = ears[1][1].run(ears[1][0].run(r[i])); e += x * x + y * y; } if (to - k > half / 3) powers.push(e / (to - k)); }
  }
  powers.sort((a, b) => b - a);
  const top = powers.slice(0, Math.max(1, powers.length >> 1));
  return -0.69 + 10 * Math.log10(Math.max(1e-12, top.reduce((a, b) => a + b, 0) / top.length));
}
/** Louder, and never over the top: a gain that brings the drops to where they should be, an edge that is rounded, and a hand that is on the fader before the peak is there. */
function finished(l, r, drops) {
  const n = l.length, floors = [new Biquad(RATE, "high", 30, 0.7), new Biquad(RATE, "high", 30, 0.7)];
  for (let i = 0; i < n; i++) { l[i] = floors[0].run(l[i]); r[i] = floors[1].run(r[i]); }
  // (Its limiter takes some of it again.)
  const gain = db(clamp(DROP + 0.8 - loudnessOf(l, r, drops), -18, 18)), ahead = 96, up = 1 - keep(0.0007, RATE), down = 1 - keep(0.07, RATE), held = new Float32Array(ahead * 2);
  const bend = (x) => { const a = Math.abs(x); return a < 0.7 ? x : Math.sign(x) * (0.7 + 0.55 * Math.tanh((a - 0.7) / 0.55)); };
  let g = 1, peak = 0, hold = 0;
  for (let i = 0; i < n + ahead; i++) {
    const a = i < n ? bend(l[i] * gain) : 0, b = i < n ? bend(r[i] * gain) : 0, top = Math.max(Math.abs(a), Math.abs(b)), k = (i % ahead) * 2, x = held[k], y = held[k + 1];
    held[k] = a; held[k + 1] = b;
    if (top >= peak) { peak = top; hold = ahead; } else if (hold > 0) hold--; else peak += (top - peak) * 0.02;
    const want = peak > CEILING ? CEILING / peak : 1; g += (want - g) * (want < g ? up * 1.6 : down);
    if (i >= ahead) { l[i - ahead] = clamp(x * g, -0.97, 0.97); r[i - ahead] = clamp(y * g, -0.97, 0.97); }
  }
  // Let in and out, so that neither end is a step.
  for (let i = 0; i < Math.min(240, n >> 1); i++) { const w = i / 240; l[i] *= w; r[i] *= w; l[n - 1 - i] *= w; r[n - 1 - i] *= w; }
}
/** The same at one go. */
export function render(score, heard, cloth, span, tell = () => {}) { const work = playing(score, heard, cloth, span); for (;;) { const { done, value } = work.next(); if (done) return value; tell(value); } }
/** A WAV of it, 16 bits. */
export function wavOf(l, r) {
  const n = l.length, v = new DataView(new ArrayBuffer(44 + 4 * n)), text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); v.setUint32(4, 36 + 4 * n, true); text(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, RATE, true); v.setUint32(28, 4 * RATE, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); text(36, "data"); v.setUint32(40, 4 * n, true);
  const all = new Int16Array(v.buffer, 44);
  for (let i = 0; i < n; i++) { all[2 * i] = Math.round(clamp(l[i], -1, 1) * 32767); all[2 * i + 1] = Math.round(clamp(r[i], -1, 1) * 32767); }
  return v.buffer;
}
