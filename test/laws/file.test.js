// What a file may be, and what is made of it.
import test from "node:test";
import assert from "node:assert/strict";
import { LONGEST, RATE, Resampler, Unfit, kindOf, readMp3, readWav } from "../../remix/file.js";
import { tone, wavFile } from "../tracks.js";

const near = (a, b, by, from = 0, to = a.length) => { for (let i = from; i < to; i++) if (Math.abs(a[i] - b[i]) > by) assert.fail(`${a[i]} is not ${b[i]} at ${i}`); };

test("every way a WAV is written gives the same sound", async () => {
  const { l } = tone(0.5, 440, 0.5), r = l.map((x) => -x / 2);
  for (const how of [{ bits: 8 }, { bits: 16 }, { bits: 24 }, { bits: 32 }, { bits: 32, float: true }, { bits: 64, float: true }, { bits: 24, wide: true }]) {
    const file = wavFile([l, r], how), got = await readWav(file);
    assert.equal(await kindOf(file), "wav");
    assert.equal(got.l.length, l.length);
    near(got.l, l, how.bits === 8 ? 0.012 : 1e-4); near(got.r, r, how.bits === 8 ? 0.012 : 1e-4);
  }
});
test("one side is both sides", async () => { const { l, r } = await readWav(wavFile([tone(0.3).l])); assert.equal(l, r); });
test("other rates are brought to ours without another sound in them", async () => {
  for (const rate of [8000, 11025, 22050, 44100, 88200, 96000, 192000]) {
    const n = 2 * rate, x = Float32Array.from({ length: n }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 997 * i) / rate)), to = new Resampler(rate, RATE, 1, 2 * RATE);
    // (In pieces that fit nothing.)
    for (let at = 0; at < n; at += 7777) to.push([x.subarray(at, Math.min(n, at + 7777))]);
    const [y] = to.done(), want = Float32Array.from(y, (_, i) => 0.5 * Math.sin((2 * Math.PI * 997 * i) / RATE));
    near(y, want, 0.002, 2000, y.length - 2000);
  }
});
test("what lies over the lower rate is gone, and does not fold down", async () => {
  const rate = 96000, to = new Resampler(rate, RATE, 1, RATE);
  to.push([Float32Array.from({ length: rate }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 31000 * i) / rate))]);
  const [y] = to.done();
  assert.ok(Math.max(...y.subarray(1000, 40000).map(Math.abs)) < 0.001);
});
test("a WAV that was cut off, or never finished, is read as far as it goes", async () => {
  const { l } = tone(0.5), file = wavFile([l]);
  assert.equal((await readWav(file.slice(0, file.size - 10001))).l.length, l.length - 5001);
  assert.equal((await readWav(wavFile([l], { size: 0xffffffff }))).l.length, l.length);
  assert.equal((await readWav(wavFile([l], { size: 0 }))).l.length, l.length);
  const chunk = [...new TextEncoder().encode("LIST"), 3, 0, 0, 0, 1, 2, 3, 0];
  assert.equal((await readWav(wavFile([l], { before: chunk }))).l.length, l.length);
});
test("a very long WAV is read to the longest there may be, and says so", async () => {
  const got = await readWav(wavFile([new Float32Array(4000 * (LONGEST + 20))], { rate: 4000, bits: 8 }));
  assert.equal(got.l.length, LONGEST * RATE); assert.ok(got.cut);
});
test("what is no sound is turned away in words", async () => {
  const bad = [new Blob([]), new Blob(["%PDF-1.7 not at all"]), new Blob([Uint8Array.from({ length: 70000 }, (_, i) => (i * 7919) >> 3)])];
  for (const file of bad) await assert.rejects(kindOf(file), Unfit);
  for (const file of [new Blob(["RIFF1234WAVE"]), new Blob(["RIFF1234WAVEdata"]), wavFile([new Float32Array(0)]), wavFile([tone(0.1).l], { bits: 32, float: true }).slice(0, 30)]) await assert.rejects(readWav(file), Unfit);
});

/** Frames of 128 kbit at 44.1 kHz with nothing in them. */
const frames = (n) => { const out = new Uint8Array(417 * n); for (let i = 0; i < n; i++) out.set([0xff, 0xfb, 0x90, 0x00], 417 * i); return out; };
test("an MP3 is its frames, whatever stands before, between and after them", async () => {
  const id3 = new Uint8Array(10 + 300); id3.set([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 2, 44]);
  const file = new Blob([id3, frames(20), new Uint8Array(900), frames(30), "TAG", new Uint8Array(125)]);
  assert.equal(await kindOf(file), "mp3");
  const { data, seconds, cut } = await readMp3(file);
  assert.equal(data.byteLength, 50 * 417); assert.ok(Math.abs(seconds - (50 * 1152) / 44100) < 1e-9); assert.ok(!cut);
});
test("a long MP3 is cut at a frame, and its table is left out", async () => {
  const first = frames(1); first.set([0x58, 0x69, 0x6e, 0x67], 36);
  const { data, seconds, cut } = await readMp3(new Blob([first, frames(19000)]));
  assert.ok(cut && seconds >= LONGEST && seconds < LONGEST + 0.03); assert.equal(data.byteLength % 417, 0);
  assert.notEqual(new Uint8Array(data)[36], 0x58);
  assert.equal((await readMp3(new Blob([first, frames(50)]))).data.byteLength, 51 * 417);
});
test("an MP3 with no frames in it is turned away", async () => { await assert.rejects(readMp3(new Blob(["ID3", new Uint8Array(4000)])), Unfit); });
