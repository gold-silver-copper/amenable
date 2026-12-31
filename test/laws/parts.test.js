import assert from "node:assert/strict";
import { test } from "node:test";
import { cleaned, listen } from "../../remix/listen.js";
import { GRAIN, apart, trusted } from "../../remix/parts.js";
import { struckOf, told } from "../../remix/stems.js";
import { song, whole } from "../tracks.js";

const SIZE = 4 * 2049 * 476, clean = whole(cleaned(song()));
/** A net that holds all it hears for one part, so many times as loud. */
const says = (part, gain = 1) => async (spec) => { const out = new Float32Array(4 * SIZE); for (let i = 0; i < SIZE; i++) out[part * SIZE + i] = gain * spec[i]; return out; };
const parts = async (run) => ({ ...(await apart(clean, run)), grain: GRAIN });
const loud = (x) => Math.sqrt(x.reduce((a, y) => a + y * y, 0) / x.length);

test("a track goes through the net's rate, its pieces and back, and is where it was", async () => {
  const { vl, vr, dl, dr } = await parts(says(3));
  assert.equal(vl.length, clean.l.length);
  for (const [x, y] of [[vl, clean.l], [vr, clean.r]]) {
    // (What is over the net's own rate is gone, so it is not all the same.)
    let [xy, xx, yy] = [0, 0, 0];
    for (let i = 0; i < y.length; i++) { const v = x[i] * GRAIN; xy += v * y[i]; xx += v * v; yy += y[i] * y[i]; }
    assert.ok(xy / Math.sqrt(xx * yy) > 0.98, `alike to ${xy / Math.sqrt(xx * yy)}`);
    assert.ok(Math.abs(Math.sqrt(xx / yy) - 1) < 0.03, `${Math.sqrt(xx / yy)} times as loud`);
  }
  assert.ok(dl.every((x) => x === 0) && dr.every((x) => x === 0));
});

test("where the net hears a singer it is believed, and where it hears none whoever leads is guessed", async () => {
  const heard = whole(listen(clean)), n = clean.l.length, guess = whole(struckOf(clean, [[0, n]], heard, new Map())).part("lead", 0, n);
  const sung = await parts(says(3)), was = sung.vl.slice();
  whole(told(clean, heard, new Map(), sung));
  assert.deepEqual(sung.vl, was);
  const none = await parts(says(0)), kept = new Map();
  whole(told(clean, heard, kept, none));
  assert.ok(loud(guess) > 0.001);
  assert.ok(loud(guess.map((x, i) => x - none.vl[i] * GRAIN)) < 0.02 * loud(guess));
  assert.ok(kept.get(0).clean);
});

test("a graphics chip that is not there, gives up or reckons wrong is done without, and a good one is kept to", async () => {
  const spec = Float32Array.from({ length: SIZE }, (_, i) => ((Math.sin(i * 12.9898) * 43758.5453) % 1)), right = says(2), none = new Float32Array(SIZE);
  const tried = async (quickly, given = spec) => { let slow = 0; const run = trusted(quickly, async () => (x) => { slow++; return right(x); }), out = [await run(given), await run(given)]; assert.ok(out.every((said) => said[2 * SIZE + 5] === given[5])); return slow; };
  let runs = 0;
  assert.equal(await tried(async () => right), 0);
  assert.equal(await tried(async () => right, none), 0);
  assert.equal(await tried(async () => { throw new Error("there is none"); }), 2);
  assert.equal(await tried(async () => async (x) => { if (runs++) throw new Error("it was taken away"); return right(x); }), 1);
  assert.equal(await tried(async () => async () => new Float32Array(4 * SIZE)), 2);
  assert.equal(await tried(async () => async () => new Float32Array(4 * SIZE).fill(NaN)), 2);
  assert.equal(await tried(async () => async (x) => (await right(x)).reverse()), 2);
});
