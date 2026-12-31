// What is true of a made-up song is heard.
import { test } from "node:test";
import assert from "node:assert/strict";
import { prepared } from "../../remix.js";
import { alone, loop, song, tone, waltz, weather } from "../tracks.js";

const near = (all, x) => { let best = Infinity; for (const y of all) best = Math.min(best, Math.abs(x - y)); return best; };
test("each beat is found where it is, though it drifts", () => {
  for (const [bpm, to] of [[124, 124], [96, 104], [150, 141], [172, 172]]) {
    const s = song({ bpm, to, bars: 24 }), { heard } = prepared(s), own = s.beats.flatMap((b, i) => [b, (b + (s.beats[i + 1] ?? b)) / 2]).map((b) => b * 48000), off = heard.beats.slice(2, -4).map((b) => near(own, b) / 48).sort((a, b) => a - b);
    assert.ok(Math.abs(Math.log2(heard.bpm / s.bpm) - Math.round(Math.log2(heard.bpm / s.bpm))) < 0.02, `${bpm} to ${to}: heard as ${heard.bpm.toFixed(1)}`);
    assert.ok(off[Math.floor(0.9 * off.length)] < 14, `${bpm} to ${to}: 90% within ${off[Math.floor(0.9 * off.length)].toFixed(1)} ms`);
    assert.equal(heard.meter, 4, `${bpm}: ${heard.meter}`);
  }
});
test("the first beat of a bar, the key, the refrain and what is quiet", () => {
  const s = song({ bpm: 124, bars: 32 }), { heard } = prepared(s), { key, places } = heard, bar = (60 / 124) * 4;
  const one = heard.beats[heard.first] / 48000 - 0.3; assert.ok(Math.abs(one / bar - Math.round(one / bar)) < 0.06, `the one lies ${(one / bar).toFixed(2)} bars in`);
  assert.ok((key.tonic === 9 && key.mode !== "major") || (key.tonic === 0 && key.mode === "major"), JSON.stringify(key));
  const part = (p) => Math.floor((heard.each[p.bar - 1].from - 0.3) / bar / 4 + 0.15); assert.ok([2, 3, 6, 7].includes(part(places.hook)), `the hook is in part ${part(places.hook)}`); assert.ok([0, 4, 7].includes(part(places.quiet)) || heard.each[places.quiet.bar - 1].loud < -6, `the quiet is in part ${part(places.quiet)}`);
});
test("a waltz is heard in three", () => { for (const bpm of [132, 168]) { const { heard } = prepared(waltz(bpm, 48)); assert.equal(heard.meter, 3, `${bpm}`); } });
test("whatever it is given, it gives beats that go up and numbers that are some", () => {
  for (const [name, x] of Object.entries({ loop: loop(), alone: alone(), weather: weather(), tone: tone(9), silence: tone(5, 440, 0), short: tone(1.2) })) {
    const { heard } = prepared(x); assert.ok(heard.beats.length > 8 && heard.beats.every((b, i, all) => Number.isFinite(b) && (!i || b > all[i - 1])), name);
    assert.ok(heard.bars >= 1 && heard.places.hook.bar >= 1 && [...Object.values(heard.gains), heard.tuning, heard.bpm, ...heard.words, ...heard.hits].every(Number.isFinite), name);
  }
});
