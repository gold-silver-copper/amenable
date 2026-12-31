// What has to be true of the sound.
import test from "node:test";
import assert from "node:assert/strict";
import { random } from "../../music/random.js";
import { Fft } from "../../remix/fft.js";
import { RATE, readWav } from "../../remix/file.js";
import { cleaned, listen } from "../../remix/listen.js";
import { CEILING, WANTED, depth, loudness, render, wavOf } from "../../remix/render.js";
import { medians, struckOf, told } from "../../remix/stems.js";
import { write } from "../../remix/write.js";
import { alone, loop, only, song, tone, weather, whole } from "../tracks.js";

const known = (track) => { const clean = whole(cleaned(track)), kept = new Map(), heard = whole(told(clean, whole(listen(clean)), kept)); return { clean, heard, kept }; };
const made = ({ clean, heard, kept }, take = 1, how) => { const score = write(heard, take); return { score, ...whole(render(score, heard, clean, { kept, ...how })) }; };
const rms = (x, from = 0, to = x.length) => { let e = 0; for (let i = Math.floor(from); i < Math.floor(to); i++) e += x[i] ** 2; return Math.sqrt(e / Math.max(1, Math.floor(to) - Math.floor(from))); };
const db = (x) => 20 * Math.log10(Math.max(x, 1e-9));

for (const [name, make] of Object.entries({ song: () => song({ bars: 16 }), loop, alone, weather, "a second of a tone": () => tone(1), "a drum by itself": () => { const t = loop(120); return only(4, (s, i) => (s % 0.5 < 0.05 ? t.l[i % 2400] : 0)); } })) test(`${name}: loud, whole, safe, and over when it is over`, () => {
  const { l, r, score, meters } = made(known(make()));
  assert.equal(l.length, score.frames);
  let top = 0;
  for (const x of [l, r]) for (let i = 0; i < x.length; i++) { if (!Number.isFinite(x[i])) assert.fail(`no number at ${i}`); top = Math.max(top, Math.abs(x[i])); }
  assert.ok(top <= CEILING + 1e-6 && top > 0.5, `${top}`);
  const loud = db(loudness(l, r));
  assert.ok(loud > -16 && loud < -6, `${loud}`);
  assert.ok(Math.abs(l.at(-1)) < 1e-3);
  let sum = 0;
  for (const x of l) sum += x;
  assert.ok(Math.abs(sum / l.length) < 0.003);
  // Nowhere but where it holds its breath is there a second of nothing.
  for (let at = 0; at + RATE < l.length - 3 * RATE; at += RATE) assert.ok(rms(l, at, at + RATE) > 0.001, `silent at ${at / RATE}`);
  const drop = meters.find((m) => m.name === "hook"), still = meters.find((m) => m.name === "still");
  assert.ok(db(drop.source / drop.drums) > -12 && db(drop.source / drop.drums) < 8, `the track stands ${db(drop.source / drop.drums)} dB to the drums`);
  assert.ok(still.source > still.drums, "a breath is the track's");
  const full = score.scenes.filter((s) => s.name === "all").at(-1), quiet = score.scenes.find((s) => s.name === "still"), far = db(rms(l, full.f, full.f + full.n) / rms(l, quiet.f, quiet.f + quiet.n));
  assert.ok(far > 3.5, `the last drop is ${far} dB over a breath`);
});
test("a song that lives in its lows has a remix that does", () => {
  const plain = song({ bars: 16 }), heavy = song({ bars: 16 }), under = (track) => { const { l, r } = made(known(track)); return depth(l, r); };
  for (let i = 0; i < heavy.l.length; i++) { const x = 0.35 * Math.sin((2 * Math.PI * 46 * i) / RATE); heavy.l[i] += x; heavy.r[i] += x; }
  const [a, b] = [under(plain), under(heavy)];
  assert.ok(b > a + 1, `${a} and ${b}`);
});
test("in a drop the track stands to the drums as it should, soft or loud", () => {
  for (const make of [() => song({ bars: 16 }), () => song({ bars: 16, drums: false }), loop]) {
    const { clear } = made(known(make())).meters.find((m) => m.name === "hook"), far = db(clear.source / clear.drums / WANTED.source);
    assert.ok(Math.abs(far) < 3, `${far}`);
  }
});
test("the same take is the same sound; without the track there is another", () => {
  const a = known(loop()), one = made(a), two = made(a), mute = made(a, 1, { only: ["drums", "bass"] });
  assert.deepEqual(one.l, two.l); assert.notDeepEqual(one.l, mute.l);
});
test("a cut does not click: of a pure tone, however it is cut, no step is larger than its own", () => {
  // (Low, so that a click would be the only fast thing in it. In its own time it is one flow, its pitch untouched.)
  const { clean, heard } = known(tone(12, 110, 0.3)), score = write(heard, 2);
  for (const k of ["cuts", "strokes", "notes"]) score[k] = [];
  score.words = score.words.map((w) => ({ ...w, echo: 0, room: 0, tone: 0, crush: 1 }));
  const { l } = whole(render(score, heard, clean, { only: ["source"] }));
  const steep = new Float32Array(Math.floor(l.length / 4800));
  for (let k = 0; k < steep.length; k++) for (let i = 4800 * k + 2; i < 4800 * k + 4800; i++) steep[k] = Math.max(steep[k], Math.abs(l[i] - 2 * l[i - 1] + l[i - 2]));
  // A step of a tenth would be a bend of a tenth.
  assert.ok(Math.max(...steep) < 0.06, `${Math.max(...steep)} at ${steep.indexOf(Math.max(...steep)) / 10} s`);
});
test("a transform is what it says, and comes back", () => {
  for (const n of [2, 4, 8, 32, 64, 512]) {
    const rand = random(n), x = Float64Array.from({ length: n }, () => rand() - 0.5), y = Float64Array.from({ length: n }, () => rand() - 0.5), re = x.slice(), im = y.slice(), fft = new Fft(n);
    fft.run(re, im);
    for (let k = 0; k < n; k++) { let [a, b] = [0, 0]; for (let i = 0; i < n; i++) { const w = (-2 * Math.PI * ((i * k) % n)) / n, c = Math.cos(w), s = Math.sin(w); a += x[i] * c - y[i] * s; b += x[i] * s + y[i] * c; } assert.ok(Math.abs(a - re[k]) < 1e-9 && Math.abs(b - im[k]) < 1e-9, `${n}: ${k}`); }
    fft.run(im, re);
    for (let i = 0; i < n; i++) assert.ok(Math.abs(re[i] / n - x[i]) < 1e-12 && Math.abs(im[i] / n - y[i]) < 1e-12);
  }
});
test("a middle is the middle of its neighbours", () => {
  const x = Float32Array.from({ length: 60 }, (_, i) => (i * 37) % 23), out = new Float32Array(60);
  medians(x, 0, 1, 60, 3, out, 0, 1);
  for (let i = 3; i < 57; i++) assert.equal(out[i], [...x.slice(i - 3, i + 4)].sort((a, b) => a - b)[3]);
});
test("what is struck comes away from what sings, and together they are the track", () => {
  const n = 4 * RATE, note = tone(4, 440, 0.2).l, click = Float32Array.from({ length: n }, (_, i) => (i % 24000 < 240 ? 0.5 * (((i * 7919) % 200) / 100 - 1) : 0)), l = note.map((x, i) => x + click[i]);
  const all = whole(struckOf({ l, r: l }, [[RATE, 3 * RATE]])), { share } = all, struck = all.part("l", 0, n), from = 0;
  let [kept, lost] = [0, 0];
  for (let i = RATE; i < 3 * RATE; i++) { kept += struck[i - from] * click[i]; lost += struck[i - from] * note[i]; }
  const e = (x) => { let s = 0; for (let i = RATE; i < 3 * RATE; i++) s += x[i] ** 2; return s; };
  assert.ok(kept / e(click) > 0.6, `${kept / e(click)}`); assert.ok(Math.abs(lost) / e(note) < 0.1, `${lost / e(note)}`); assert.ok(share > 0 && share < 1);
});
test("who leads comes away from a band that does the same in every bar", () => {
  // Eight bars of one chord and a drum on both sides, and over them a tune that is another in each.
  const band = only(16, () => 0), { l } = tone(16, 220, 0.12), voice = new Float32Array(l.length), up = [660, 742, 834, 990, 880, 1112, 588, 1320];
  for (let i = 0; i < l.length; i++) { const bar = Math.floor(i / 96000), t = (i % 96000) / RATE; voice[i] = 0.2 * Math.sin(2 * Math.PI * up[bar] * t) * Math.min(1, 20 * t, 20 * (2 - t)); band.l[i] = band.r[i] = l[i] + voice[i]; }
  // (A bar is two seconds; near each is every other.)
  const heard = { twins: (at) => { const bar = Math.max(0, Math.min(7, Math.floor(at / 96000))); return [1, 2, 3, 4].map((k) => at + 96000 * (((bar + k) % 8) - bar)); } };
  const kept = new Map(), all = whole(struckOf(band, [[96000 * 2, 96000 * 6]], heard, kept)), from = 96000 * 2, lead = all.part("lead", from, 96000 * 6);
  // (What was worked out once is not worked out again, and it is the same whoever asks for how much.)
  const pieces = [...kept.values()], again = whole(struckOf(band, [[96000 * 3, 96000 * 5]], heard, kept)); assert.deepEqual([...kept.values()], pieces); assert.equal(again.near(96000 * 4), all.near(96000 * 4));
  assert.deepEqual(whole(struckOf(band, [[96000 * 4, 96000 * 4 + 9]], heard)).part("lead", 96000 * 4, 96000 * 5), all.part("lead", 96000 * 4, 96000 * 5));
  let [with_, own, chord, sung] = [0, 0, 0, 0];
  for (let i = 96000 * 2; i < 96000 * 6; i++) { const x = lead[i - from]; with_ += x * voice[i]; own += voice[i] ** 2; chord += x * l[i]; sung += l[i] ** 2; }
  assert.ok(with_ / own > 0.7, `${with_ / own}`); // (Of what the band does have in every bar a little is let in, or he would be full of holes.)
  assert.ok(Math.abs(chord) / sung < 0.35, `${chord / sung}`);
});
test("what is saved is what was made", async () => {
  const { l, r } = song({ bars: 4 }), back = await readWav(new Blob([wavOf(l, r)]));
  assert.equal(back.l.length, l.length);
  for (let i = 0; i < l.length; i += 7) assert.ok(Math.abs(back.r[i] - Math.max(-1, Math.min(1, r[i]))) < 1.5e-4);
});
