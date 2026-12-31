// What has to be true of what is heard in a song.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Unfit } from "../../ears/file.js";
import { glance, whole } from "../../ears/glance.js";
import { singer } from "../../ears/singer.js";
import { study } from "../../ears/study.js";
import { compared } from "../lantern.js";
import { alone, loop, only, song, tone, waltz, weather } from "../tracks.js";

const ones = (beats, meter, from = 0) => beats.filter((_, b) => b >= from && (b - from) % meter === 0).map((b) => b * 48000), seen = (s) => { const known = whole(glance(s)); return Object.assign(known, whole(study(s, known))); };

test("a machine's beat is found to some thousandths of a second, and its bars", () => {
  for (const bpm of [84, 97.3, 124, 141]) {
    const s = song({ bpm }), known = seen(s), c = compared(known, { beats: s.beats.map((b) => b * 48000), ones: ones(s.beats, 4), bpm });
    assert.ok(known.machine, `${bpm} is a machine's`); assert.ok(Math.abs(c.ratio - 1) < 0.004 || Math.abs(c.ratio - 0.5) < 0.004 || Math.abs(c.ratio - 2) < 0.004, `${bpm} is taken for ${known.bpm}`);
    if (Math.abs(c.ratio - 1) < 0.004) { assert.ok(c.wide < 14, `${bpm}: ${c.wide} ms off, ${c.late} late`); assert.ok(c.ones > 0.9, `${bpm}: ${c.ones} of its bars begin there`); }
  }
});
test("a beat that drifts is followed", () => { const s = song({ bpm: 98, to: 112 }), known = seen(s), c = compared(known, { beats: s.beats.map((b) => b * 48000), ones: ones(s.beats, 4), bpm: s.bpm }); assert.ok(c.wide < 30, `${c.wide} ms off`); });
test("a waltz is one", () => { assert.equal(seen(waltz()).meter, 3); assert.equal(seen(song()).meter, 4); });
test("its key is a minor", () => { const { key } = seen(song()); assert.ok((key.tonic === 9 && key.mode !== "major") || (key.tonic === 0 && key.mode === "major"), JSON.stringify(key)); });
test("the hook is in the refrain", () => { const { hook } = seen(song()); assert.ok((hook >= 8 && hook < 16) || (hook >= 24 && hook < 32), `bar ${hook}`); });
test("what has no beat is given one", () => { for (const s of [alone(), weather(), tone(12), loop()]) { const k = seen(s); assert.ok(k.bpm > 60 && k.bpm < 180 && k.beats.every((b, i) => !i || b > k.beats[i - 1])); } });
test("silence and scraps are turned away in words", () => { assert.throws(() => seen(only(3, () => 0)), Unfit); assert.throws(() => seen(tone(0.3)), Unfit); });
test("a singer is heard where he sings, and what he sings", () => {
  const s = song(), voice = only(s.l.length / 48000, (t) => (t % 4 < 2 ? 0.25 * Math.sin(2 * Math.PI * 220 * t) * Math.min(1, (t % 0.5) / 0.02) * Math.max(0, 1 - (t % 0.5) / 0.45) : 0)), quiet = only(s.l.length / 48000, () => 0), known = seen(s), more = whole(singer(known, { voice, drums: quiet }));
  assert.ok(more.sings); const midi = more.syllables.map((x) => x.midi).filter(Boolean).sort((a, b) => a - b); assert.ok(Math.abs(midi[midi.length >> 1] - 57) < 0.3, `${midi[midi.length >> 1]}`);
  assert.ok(Math.abs(more.lines.length - s.l.length / 48000 / 4) < 3, `${more.lines.length} lines`); assert.equal(whole(singer(known, { voice: quiet, drums: quiet })).sings, false);
});
