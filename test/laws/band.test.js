// The band: what is written for it can be played, and is in the song's harmony; and the recording lies on its beat.
import test from "node:test";
import assert from "node:assert/strict";
import { random } from "../../music/index.js";
import { paceOf } from "../../band/arrange.js";
import { BANDS, INSTRUMENTS, KITS, SEATS, playerFor } from "../../band/cast.js";
import { bass, counter, reharmonised, tones, voicings } from "../../band/lines.js";
import { retimed } from "../../band/takes.js";
import { broken, chopped, hands, printed } from "../../band/beats.js";
import { cut } from "../../band/cuts.js";
import { sung } from "../../ear/tune.js";
import { tone } from "../tracks.js";

const key = { tonic: 9, scale: [0, 2, 3, 5, 7, 8, 10] }, way = [[9, "m"], [5, ""], [0, ""], [7, ""]].map(([root, kind], i) => ({ root, kind, at: 4 * i, long: 4, sure: 1 })), rand = () => random("law");
test("every seat of every band has somebody who can sit there", () => { for (const b of BANDS) for (const seat in SEATS) for (const name of b[seat]) { assert.ok(SEATS[seat].could.includes(name), `${b.name}: ${name} as ${seat}`); assert.ok(INSTRUMENTS[name] || KITS[name]); assert.ok(playerFor(seat, name).make); } });
test("a bass stays where a bass is, and stands on the chord when it changes", () => {
  for (const how of ["long", "dig", "run", "gallop", "off", "trap"]) { const line = bass(way, 16, key, rand(), { way: how }); assert.ok(line.every((e) => e.midi >= 28 && e.midi <= 52 && e.long > 0), how); for (const c of way) { const first = line.find((e) => e.at >= c.at - 1e-6 && e.at < c.at + 2); assert.equal(first.midi % 12, c.root, `${how} at ${c.at}`); } }
});
test("other chords have the tune in them", () => {
  const tune = [[76, 0, 4], [72, 4, 4], [79, 8, 4], [74, 12, 4]].map(([midi, at, long]) => ({ midi, at, long, sure: 1 }));
  for (let i = 0; i < 20; i++) for (const c of reharmonised(way, tune, key, random(`re ${i}`), 1)) { const over = tune.find((e) => e.at <= c.at && e.at + e.long > c.at); assert.ok(!tones(c).some((t) => (over.midi - t + 12) % 12 === 1), `${c.root}${c.kind} under ${over.midi}`); }
});
test("chords move by as little as they can", () => { const v = voicings(way, 57); for (let i = 1; i < v.length; i++) assert.ok(Math.abs(v[i].reduce((a, b) => a + b) / v[i].length - v[i - 1].reduce((a, b) => a + b) / v[i - 1].length) < 5); });
test("an answer is given where the tune is silent", () => { const tune = [{ at: 0, long: 1, midi: 76 }, { at: 1, long: 1, midi: 74 }, { at: 8, long: 2, midi: 72 }], line = counter(tune, way, 16, key, rand()); assert.ok(line.length); for (const e of line) assert.ok(!tune.some((t) => e.at < t.at + t.long - 1e-6 && e.at + e.long > t.at + 1e-6), `${e.at}`); });
test("a break is as long as it should be, however it is cut", () => {
  const pattern = { kick: Array(16).fill(0.3), snare: [], hat: [] };
  for (const meter of [4, 3]) for (const hand of hands) { const reel = printed(broken(rand(), { pattern, meter, double: 2 }), "break", { bpm: 138 }), line = chopped(reel, 8, meter, rand(), { wild: 1, hand }); assert.equal(Number(line.len), 8 * meter); assert.ok(line.events.length > 8 * meter); }
});
test("a cut take is as long as it was", () => { const reel = printed(broken(rand(), { pattern: { kick: [] }, meter: 4, double: 1 }), "break", { bpm: 138 }).loop(32); for (const deeds of ["gentle", "singer", "record"]) assert.equal(Number(cut(reel, random(deeds), { wild: 1, deeds, calm: 0.5 }).len), 32); });
test("a song fast or slow is played at a pace of ours, and not far from its own voice", () => { for (let bpm = 62; bpm < 206; bpm += 3) for (let i = 0; i < 5; i++) { const p = paceOf(bpm, random(i)); assert.ok(p.tempo >= 160 && p.tempo <= 206); assert.ok(Math.abs(Math.log2(p.faster / 2 ** (p.up / 12))) < 0.36, `${bpm}: ${JSON.stringify(p)}`); } });
test("a take has its beats where they should be, and its pitch", () => {
  const n = 48000 * 12, x = new Float32Array(n), beats = Float64Array.from({ length: 24 }, (_, i) => 5000 + i * 23000 + 300 * Math.sin(i)), rate = 48000;
  for (const b of beats) for (let i = 0; i < 400; i++) x[Math.round(b) + i] += (1 - i / 400) * Math.sin(i * 0.9);
  const [y] = retimed({ l: x, r: x }, beats, 2, 16, 20000, 2 ** (2 / 12));
  for (let b = 1; b < 15; b++) { let [e, at] = [0, 0]; for (let i = b * 20000 - 3000; i < b * 20000 + 3000; i++) if (Math.abs(y[i]) > e) { e = Math.abs(y[i]); at = i; } assert.ok(Math.abs(at - b * 20000) < 0.016 * rate, `beat ${b} is ${(at - b * 20000) / 48} ms off`); }
  const a = tone(12, 220), [z] = retimed(a, beats, 0, 20, 20000, 2 ** (2 / 12)), { pitch } = sung(z), heard = [...pitch].filter((p) => p).sort((p, q) => p - q)[pitch.filter((p) => p).length >> 1];
  assert.ok(Math.abs(heard - 59) < 0.15, `${heard}`);
});
