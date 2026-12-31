// The song is heard as it was made, and laid on the grid without a seam.
import test from "node:test";
import assert from "node:assert/strict";
import { listen, singing } from "../../song/listen.js";
import { Cloth, guessed, pacesOf, semisOf, woven } from "../../song/cloth.js";
import { clicksOf } from "../../breed/critic.js";
import { alone, loop, only, song, tone, waltz, weather } from "../tracks.js";

const RATE = 48000, middle = (x) => [...x].sort((a, b) => a - b)[x.length >> 1];
/** How far each beat there is lies from one that was found, in ms. */
const off = (heard, beats) => beats.filter((t) => t > 1 && t * RATE < heard.beats.at(-1) - RATE).map((t) => 1000 * Math.min(...Array.from(heard.beats, (b) => Math.abs(b / RATE - t)))).sort((a, b) => a - b);

test("its beat is found to some hundredths of a second", (t) => { for (const bpm of [84, 124, 158]) { const x = song({ bpm }), h = listen(x), e = off(h, x.beats); t.diagnostic(`${bpm}: found ${h.bpm.toFixed(2)}, off by ${middle(e).toFixed(1)} ms, 90% within ${e[Math.floor(0.9 * e.length)].toFixed(1)}; sure ${h.sure.toFixed(2)}; ${h.key.name}; one ${(h.first)} in ${h.meter}; on it and beside it ${h.firm.map((v) => v.toFixed(2))}`); assert.ok(e[Math.floor(0.9 * e.length)] < 14, `${bpm}`); assert.equal(h.meter, 4); } });
test("and where it drifts it is followed", (t) => { const x = song({ bpm: 112, to: 128 }), h = listen(x), e = off(h, x.beats); t.diagnostic(`off by ${middle(e).toFixed(1)} ms, 90% within ${e[Math.floor(0.9 * e.length)].toFixed(1)}; ${h.bpm.toFixed(1)}, on it and beside it ${h.firm.map((v) => v.toFixed(2))}`); assert.ok(e[Math.floor(0.9 * e.length)] < 20); });
test("the first beat of its bars is the first", () => { const x = song(), h = listen(x), one = h.beats[h.first] / RATE, k = x.beats.reduce((b, t, i) => (Math.abs(t - one) < Math.abs(x.beats[b] - one) ? i : b), 0); assert.equal(k % 4, 0, `beat ${k}`); });
test("a waltz is in three", (t) => { const h = listen(waltz()); t.diagnostic(`${h.bpm.toFixed(1)} in ${h.meter}`); assert.equal(h.meter, 3); });
test("its key and its bass are heard", () => { const h = listen(song()); assert.match(h.key.name, /A minor|C major/); const want = [9, 5, 0, 7], got = Array.from({ length: 16 }, (_, i) => h.roots[2 * (i + 8)]), best = Math.max(...[0, 1, 2, 3].map((d) => got.filter((r, i) => r === want[(i + d) % 4]).length)); assert.ok(best >= 11, `${best} of 16: ${got}`); });
test("its hook is where the refrain is", (t) => { const x = song(), h = listen(x), p = h.phrases[h.hooks[0]], at = (h.beats[h.first + p.bar * 4] / RATE - x.beats[0]) / (x.beats.at(-1) - x.beats[0]); t.diagnostic(`hook at ${at.toFixed(2)} of it`); assert.ok((at > 0.2 && at < 0.5) || at > 0.7, `${at}`); });
test("songs without a beat, without an end or without anything are heard all the same", () => { for (const x of [weather(), alone(), loop(), tone(3), only(12, () => 0), only(12, (t) => (t < 0.1 ? 0.5 : 0))]) { const h = listen(x); assert.ok(h.bars >= 1 && h.phrases.length >= 1 && h.hooks.length && h.verses.length && h.quiets.length); assert.ok(h.beats.every(Number.isFinite)); for (const p of pacesOf(h)) assert.ok(p.tempo > 158 && p.tempo < 208 && Number.isInteger(p.step)); } });
test("nothing it is bent by is much", () => { for (let bpm = 62; bpm < 190; bpm += 3) { const [near] = pacesOf({ bpm }); assert.ok(near.speed > 0.79 && near.speed < 1.34, `${bpm}: ${near.speed}`); assert.ok(Math.abs(semisOf("with", near)) <= 5); } });

test("what is drawn out keeps its pitch and has no seams", (t) => {
  const x = tone(4, 440, 0.4);
  for (const [by, semis] of [[1.25, 0], [0.82, 0], [1.1, 3]]) {
    const n = Math.floor(3 * RATE / by) , [l] = woven(x.l, x.r, (i) => 4000 + i * by, n, 2 ** (semis / 12)), a = 10000, b = n - 10000; let turns = 0; for (let i = a; i < b; i++) turns += l[i] <= 0 && l[i + 1] > 0;
    const f = (turns * RATE) / (b - a), levels = []; for (let i = a; i < b; i += 480) { let e = 0; for (let k = i; k < i + 480; k++) e += l[k] ** 2; levels.push(Math.sqrt(e / 480)); }
    t.diagnostic(`${by} as fast, ${semis} up: ${f.toFixed(1)} Hz, level ${Math.min(...levels).toFixed(3)} to ${Math.max(...levels).toFixed(3)}`);
    assert.ok(Math.abs(f / (440 * 2 ** (semis / 12)) - 1) < 0.01); assert.ok(Math.min(...levels) > 0.7 * Math.max(...levels)); assert.ok(clicksOf(l, a, b) < 0.5);
  }
});
test("what is guessed at and what is left are the song again", () => { const x = song({ bars: 8 }), h = listen(x), c = new Cloth(x, null, h, pacesOf(h)[0], 0), { voice, band, drums } = c.apart(RATE, 3 * RATE); let e = 0; for (let i = 0; i < voice[0].length; i++) e = Math.max(e, Math.abs(voice[0][i] + band[0][i] + drums[0][i] - x.l[RATE + i])); assert.ok(e < 1e-4, `${e}`); const [v] = guessed(x.l.subarray(0, RATE), x.r.subarray(0, RATE)); assert.ok(v.every(Number.isFinite)); });
test("a bar goes over into the next without a click, and every beat is on the grid", (t) => {
  const x = song(), h = listen(x), pace = pacesOf(h)[0], c = new Cloth(x, null, h, pace, 0), [l] = c.read("band", 6 * c.long, 4 * c.long); assert.ok(clicksOf(l) < 0.6, `${clicksOf(l)}`);
  // (Its own snares, on the second and fourth.)
  const [d] = c.read("drums", 8 * c.long, 4 * c.long), errors = []; for (let b = 1; b < 16; b += 2) { const at = b * c.beat; let [top, k] = [0, 0]; for (let i = at - 2400; i < at + 2400; i++) { let e = 0; for (let j = i; j < i + 48; j++) e += Math.abs(d[j]); if (e > top) { top = e; k = i; } } errors.push((k - at) / 48); }
  t.diagnostic(`snares ${errors.map((e) => e.toFixed(0)).join(" ")} ms from the grid`); assert.ok(errors.filter((e) => Math.abs(e) < 20).length >= 6, errors.join());
});
test("once the singer is told, the bars stand where they stood", () => { const x = song(), h = listen(x), y = singing(h, alone(x.l.length / RATE)); assert.equal(y.beats, h.beats); assert.equal(y.sings, true); assert.ok(y.starts.length > 5); });
