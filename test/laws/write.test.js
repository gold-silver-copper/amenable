// What has to be true of every score, whatever the track and the take.
import test from "node:test";
import assert from "node:assert/strict";
import { random } from "../../music/random.js";
import { copied, hats, under808 } from "../../remix/borrowed.js";
import { BEATS, KITS, SQUARE, TREATS, breakbeat } from "../../remix/breaks.js";
import { cleaned, listen } from "../../remix/listen.js";
import { MAKERS, SHAPES, makerOf } from "../../remix/makers.js";
import { told } from "../../remix/stems.js";
import { KITS as DRUMS } from "../../players/drums-kits.js";
import { MOODS } from "../../remix/turns.js";
import { TRICKS } from "../../remix/tricks.js";
import { agreed, fit, struckIn, write } from "../../remix/write.js";
import { alone, loop, song, tone, weather, whole } from "../tracks.js";

const hear = (track) => whole(listen(whole(cleaned(track))));
const TRACKS = Object.fromEntries(Object.entries({ song: () => song(), slow: () => song({ bpm: 82, bars: 16 }), drifts: () => song({ bpm: 96, to: 110 }), loop: () => loop(), alone: () => alone(), weather: () => weather(), tone: () => tone(1) }).map(([name, make]) => [name, hear(make())]));
const each = (f, takes = 12) => { for (const [name, heard] of Object.entries(TRACKS)) for (let take = 1; take <= takes; take++) f(write(heard, take), heard, `${name}, take ${take}`); };
const of = (score, name) => score.scenes.filter((s) => s.name === name), inside = (e, s) => e.f >= s.f && e.f < s.f + s.n;
/** How much of a scene some words fill. (One may go on into the next.) */
const filled = (words, s) => words.reduce((n, w) => n + Math.min(w.n, s.f + s.n - w.f), 0) / s.n;

test("a pace that hardly bends it", () => { for (let bpm = 70; bpm <= 160; bpm += 0.7) { const { tempo, speed, semis } = fit(bpm, random("x")); assert.ok(tempo >= 160 && tempo <= 206); assert.ok(speed > 0.8 && speed < 1.32, `${bpm}: ${speed}`); assert.ok(Math.abs(12 * Math.log2(speed) - semis) < 3.6); } });
test("a remix goes the way its track goes: its parts in their order, loud where it is loud", () => {
  for (const name of ["song", "slow", "drifts"]) for (let take = 1; take <= 18; take++) {
    const heard = TRACKS[name], score = write(heard, take);
    // (Some put it together otherwise; but the most follow it.)
    if (score.shape !== "straight") continue;
    const own = score.scenes.filter((s) => !/rise|cold|end|intro/.test(s.name)), what = `${name}, take ${take}: ${score.scenes.map((s) => `${s.name}@${s.from}`).join(" ")}`;
    own.forEach((s, i) => { if (i) assert.ok(s.from >= own[i - 1].from, what); });
    const loud = (s) => { let e = 0; for (let b = 0; b < 8; b++) e += heard.loud[heard.cell(heard.within(4 * s.from + b))] ** 2; return e; };
    assert.ok(loud(of(score, "all")[0]) > loud(of(score, "still")[0]), what);
  }
});
test("feet of a break go where the track has its own", () => {
  const leans = Array.from({ length: 32 }, (_, i) => ([0, 7, 10].includes(i % 16) ? 1 : 0)), hit = (leaning) => { let [on, all] = [0, 0]; for (let i = 0; i < 40; i++) for (const e of breakbeat(random(i), "break", leaning).strokes) if (e.hit === "kick") { all++; on += leans[e.at]; } return on / all; };
  assert.ok(hit(leans) > hit([]) + 0.15, `${hit(leans)} and ${hit([])}`);
});
test("who knows where somebody sings cuts where he takes breath, and makes an instrument of his words", () => {
  const clean = whole(cleaned(song())), plain = whole(listen(clean)), heard = whole(told(clean, whole(listen(clean)), new Map()));
  // (The tune is in the refrains, and not in the quiet beginning.)
  const about = (from, to) => { let e = 0; for (let b = from; b < to; b++) for (let q = 0; q < 4; q++) e += heard.sung[heard.cell(4 * b + q)] / (4 * (to - from)); return e; };
  assert.ok(about(8, 16) > 1.5 * about(0, 4), `${about(8, 16)} and ${about(0, 4)}`);
  assert.equal(heard.sung.length, plain.loud.length); assert.ok(heard.sung.every((x) => Number.isFinite(x) && x >= 0));
  let chants = 0;
  for (let take = 1; take <= 12; take++) {
    const score = write(heard, take), what = `take ${take}`;
    assert.deepEqual(write(heard, take), score);
    for (const w of score.words) { assert.ok(w.f >= 0 && w.n > 0 && w.f + w.n <= score.frames + 1 && w.rate > 0.2 && w.rate < 6 && w.gain > 0 && w.gain < 5, `${what}: ${JSON.stringify(w)}`); }
    chants += score.words.filter((w) => w.voice === "lead" && w.kind === "chop" && score.scenes.some((s) => /hook|other|all/.test(s.name) && inside(w, s))).length;
  }
  assert.ok(chants > 40, `${chants}`);
});
test("it is taken apart somewhere, no trick twice before all have been, and an 808 never speaks over himself", () => each((score, _, what) => {
  const tricks = score.scenes.flatMap((s) => s.tricks ?? []);
  assert.ok(tricks.length, what); assert.equal(new Set(tricks.slice(0, 8)).size, Math.min(8, tricks.length), `${what}: ${tricks}`);
  if (score.scenes.some((s) => /trap|witch/.test(s.name))) assert.ok(score.lows.length > 3, what);
  score.lows.forEach((e, i, line) => {
    assert.ok(e.f >= 0 && e.n > 0 && e.f + e.n <= score.frames && e.midi > 16 && e.midi < 60 && e.vel > 0 && e.vel <= 1, `${what}: ${JSON.stringify(e)}`);
    if (i) assert.ok(line[i - 1].f + line[i - 1].n <= e.f + 2, `${what} at ${e.f}`);
  });
}));
test("every trick is three bars of track and three of tape, without a hole or two at once, and does what it is called", () => {
  const does = {
    stairs: (x) => new Set(x.words.map((e) => e.semis)).size > 5 && x.cuts.some((e) => e.semis), staggers: (x) => x.cuts.some((e) => (e.at % 16) % 4 && e.len > 1), mirrors: (x) => x.words.some((e) => e.rev) && x.cuts.some((e) => e.rev),
    thumbs: (x) => x.words.some((e) => e.glide < 1) && x.words.some((e) => e.glide > 1) && x.cuts.some((e) => e.glide), zooms: (x) => new Set(x.words.map((e) => e.len)).size > 5, deals: (x) => x.words.some((e, i) => i && e.from < x.words[i - 1].from),
    threes: (x) => x.words.some((e) => Math.abs(e.len - 8 / 3) < 1e-6) && x.cuts.every((e) => e.len === 4), sprints: (x) => x.cuts.filter((e) => e.semis === 12).length > 5,
  };
  assert.deepEqual(Object.keys(does).sort(), Object.keys(TRICKS).sort());
  for (let i = 0; i < 60; i++) for (const [name, trick] of Object.entries(TRICKS)) {
    const made = trick({ rand: random(i), place: (step) => step / 4, scale: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17] });
    for (const line of [made.words, made.cuts]) {
      let at = 16;
      for (const e of line) { assert.ok(Math.abs(e.at - at) < 1e-6 && e.len > 0, `${name}: ${JSON.stringify(e)} and not ${at}`); at = e.at + e.len; }
      assert.ok(Math.abs(at - 64) < 1e-6, `${name} ends at ${at}`);
    }
    assert.ok(made.words.every((e) => e.from >= 0 && e.from < 16) && made.cuts.every((e) => e.cell >= 0 && e.cell < 32), name);
    assert.ok(does[name](made), `${name} does not do what it is called`);
  }
});
test("a tape gets no better by being copied; an 808 leaves the clap alone; hats are in their bars", () => {
  for (let i = 0; i < 200; i++) {
    const rand = random(i);
    const copies = copied(rand, 5), same = copies.map((x) => x.filter((e, b) => e && e.place === b && !e.rev && !e.sinks).length);
    assert.equal(same[0], 16); assert.ok(copies.every((x) => x.length === 16)); assert.ok(same[4] < 16, same.join(" "));
    assert.ok(under808(rand).every((e) => e.at !== 8 && e.at + e.len <= 16)); assert.ok(hats(rand).every((e) => e.at >= 0 && e.at < 64 && e.vel > 0 && e.vel <= 1));
  }
});
test("the same take is the same score, and another is another", () => {
  for (const heard of Object.values(TRACKS)) { assert.deepEqual(write(heard, 3), write(heard, 3)); assert.notDeepEqual(write(heard, 3).words, write(heard, 4).words); assert.notDeepEqual(write(heard, 3).loops, write(heard, 4).loops); }
});
test("another track is another score", () => assert.notDeepEqual(write(TRACKS.song).cuts, write(TRACKS.slow).cuts));
test("every event has a time, a length and a place", () => each((score, heard, what) => {
  for (const e of [...score.words, ...score.cuts, ...score.notes]) { assert.ok(e.f >= 0 && e.n > 0 && e.f + e.n <= score.frames + 1, `${what}: ${JSON.stringify(e)}`); }
  for (const w of score.words) { assert.ok(w.rate > 0.2 && w.rate < 6, `${what}: ${w.rate}`); assert.ok(w.gain > 0 && w.gain < 4); if (w.kind === "chop") assert.ok(w.src > -48000 && w.src < heard.frames + 48000 * 3, `${what}: ${w.src}`); }
  for (const e of score.strokes) assert.ok(e.vel > 0 && e.vel <= 1.01 && e.f < score.frames, `${what}: ${JSON.stringify(e)}`);
  for (const e of score.notes) assert.ok(e.hz > (heard.deep > -4.5 ? 28 : 40) && e.hz < 170 && e.bite >= 0 && e.bite <= 1);
  assert.ok(score.words.length < 6000 && score.frames < 48000 * 280);
}));
test("where the track begins again it is cut, on the beat, and no word runs over it", () => each((score, heard, what) => {
  const n = heard.count < 4 ? heard.count : 4 * heard.bars;
  for (const w of score.words) if (w.kind === "flow") assert.ok(heard.within(w.from + 1e-7) + w.n * w.pace <= n + 1e-3, `${what}: ${JSON.stringify(w)}`);
}));
test("the knife holds one piece of tape at a time", () => each((score, _, what) => { score.cuts.forEach((e, i, all) => { if (i) assert.ok(all[i - 1].f + all[i - 1].n <= e.f + 2, `${what} at ${e.f}`); }); }));
test("the hook is said plainly before it is torn, and in every drop it can be known again", () => each((score, _, what) => {
  const [drop] = of(score, "hook"), said = filled(score.words.filter((w) => inside(w, drop) && w.kind === "flow" && w.voice !== "lead"), drop);
  assert.ok(said > 0.45 && said < 0.97, `${what}: ${said}`);
  const begins = score.words.filter((w) => Math.abs(w.f - drop.f) < 2 && w.kind === "flow" && w.voice !== "lead");
  assert.ok(begins.length === 1 && begins[0].n > score.step * 3.9 && Math.abs(begins[0].from - score.casts.hook.beat) < 1e-6, what);
  const last = of(score, "all").at(-1), again = filled(score.words.filter((w) => inside(w, last) && w.kind === "flow" && w.voice !== "lead"), last);
  assert.ok(again > 0.25, `${what}: ${again}`);
}));
test("whoever leads goes on through a drop, in his own time, and what is under him is cut", () => each((score, _, what) => {
  for (const s of score.scenes.filter((s) => /hook|other|verse/.test(s.name))) {
    const lead = score.words.filter((w) => w.voice === "lead" && inside(w, s)), sung = filled(lead, s);
    assert.ok(sung > 0.55 && sung < 1, `${what}, ${s.name}: ${sung}`);
    assert.ok(lead.every((w) => w.kind === "flow"));
    lead.forEach((w, i) => { if (i) assert.ok(lead[i - 1].f + lead[i - 1].n <= w.f + 2, `${what}, ${s.name}@${s.bar}+${s.bars} of ${score.scenes.map((s) => s.name)}: ${JSON.stringify([lead[i - 1], w])}`); });
  }
}));
test("it is taken apart, and not only drummed on", () => each((score, _, what) => {
  const drops = score.scenes.filter((s) => /hook|other|all|cut/.test(s.name)), chops = score.words.filter((w) => w.kind === "chop" && drops.some((s) => inside(w, s)));
  assert.ok(chops.length > 5 * drops.length, `${what}: ${chops.length}`);
  assert.ok(new Set(chops.map((w) => Math.round(w.from * 4))).size > 5, what);
}));
test("it has a breath before the last, and is fullest at the end of it", () => each((score, _, what) => {
  const busy = (s) => [...score.cuts, ...score.strokes].filter((e) => inside(e, s) && !/hat|open/.test(e.hit)).length / s.bars, still = of(score, "still"), all = of(score, "all").at(-1);
  assert.ok(still.length, what);
  for (const s of still) assert.ok(busy(s) < 0.3 * busy(all), `${what}: ${busy(s)} and ${busy(all)}`);
  assert.ok(busy(all) > busy(of(score, "hook")[0]), what);
}));
test("no two drops are wound up to, or come into, alike; and no four bars are the four before", () => each((score, _, what) => {
  const face = (from, bars, all) => JSON.stringify(all.filter((e) => e.f >= from - 2 && e.f < from + 16 * bars * score.step - 2).map((e) => [Math.round((e.f - from) / score.step * 4), e.hit ?? e.cell, e.kit ?? e.tape]));
  const rises = of(score, "rise").map((s) => s.way), entries = score.scenes.filter((s) => /hook|other|all/.test(s.name)).map((s) => s.way);
  assert.ok(rises.length && [...rises, ...entries].every(Boolean), what);
  assert.equal(new Set(rises).size, rises.length, `${what}: ${rises}`); entries.forEach((way, i) => { assert.notEqual(way, entries[i - 1], what); assert.equal(new Set(entries.slice(0, 5)).size, Math.min(5, entries.length), `${what}: ${entries}`); });
  assert.equal(score.loops.length, 6); assert.ok(new Set(score.loops.map((l) => l.kit)).size >= 4 && new Set(score.loops.map((l) => l.beat)).size >= 3, what);
  for (const s of score.scenes.filter((s) => /hook|other|all|knife/.test(s.name))) for (let b = 4; b < s.bars; b += 4) assert.notEqual(face(s.f + 16 * b * score.step, 4, [...score.strokes, ...score.cuts]), face(s.f + 16 * (b - 4) * score.step, 4, [...score.strokes, ...score.cuts]), `${what}, ${s.name}`);
}));
test("before a drop nothing is struck", () => each((score, _, what) => {
  for (const s of of(score, "rise")) { const end = s.f + s.n; assert.ok(![...score.cuts, ...score.strokes].some((e) => e.f < end - 2 && e.f > end - 3.9 * score.step), what); }
}));
test("one can dance to a drop: the hands fall on two and four", () => each((score, _, what) => {
  const [s] = of(score, "hook"), hands = score.strokes.filter((e) => e.hit === "snare" && inside(e, s)).map((e) => Math.round((e.f - s.f) / score.step)), there = Array.from({ length: s.bars * 2 }, (_, k) => 8 * k + 4).filter((x) => hands.includes(x)).length;
  assert.ok(there / (2 * s.bars) > 0.55, `${what}: ${there} of ${2 * s.bars}`);
}));
test("what is struck again nearer is what is on the tape there", () => {
  const loop = { strokes: [{ at: 0, hit: "kick", vel: 1 }, { at: 4, hit: "snare", vel: 1 }, { at: 6, hit: "kick", vel: 0.8 }, { at: 7, hit: "snare", vel: 0.3 }] };
  assert.deepEqual(struckIn(loop, [{ at: 8, len: 4, cell: 4 }]), [{ at: 8, hit: "snare", vel: 1 }, { at: 10, hit: "kick", vel: 0.8 }]);
  assert.deepEqual(struckIn(loop, [{ at: 0, len: 1, cell: 31 }, { at: 1, len: 1, cell: 32 }]).map((e) => e.at), [1]);
  assert.deepEqual(struckIn(loop, [{ at: 0, len: 4, cell: 0, rev: true }]), []);
});
test("a tune over a phrase takes its notes from it", () => {
  // (C, E and G sound; it is in C.)
  const heard = { key: { tonic: 0, mode: "major" }, within: (b) => b, of: () => Float32Array.from({ length: 12 }, (_, i) => (i === 0 || i === 4 || i === 7 ? 1 : 0)) };
  const notes = agreed({ heard, slice: { note: 0 }, twice: 1 }, [0, 2, 5, 9, 12, -1].map((semis, at) => ({ at, semis })), { beat: 0 }).map((w) => (((w.semis) % 12) + 12) % 12);
  assert.ok(notes.every((n) => [0, 4, 7].includes(n)), notes.join(" "));
});
test("nine make a remix: a little of all first, and then nobody twice before all have had a turn", () => {
  for (const seed of ["a", "b", "c"]) {
    const track = random(seed), all = Array.from({ length: 25 }, (_, i) => makerOf(track, i + 1)), many = Object.keys(MAKERS).length;
    assert.equal(all[0], "everybody"); assert.equal(new Set(all.slice(0, many)).size, many); assert.equal(new Set(all.slice(many, 2 * many - 1)).size, many - 1);
    all.forEach((name, i) => { if (i) assert.notEqual(name, all[i - 1]); });
  }
  assert.notDeepEqual(Array.from({ length: 8 }, (_, i) => makerOf(random("a"), i + 2)), Array.from({ length: 8 }, (_, i) => makerOf(random("b"), i + 2)));
  for (const [name, m] of Object.entries(MAKERS)) {
    assert.ok(m.beats.every((x) => BEATS[x]) && m.kits.every((x) => KITS[x]) && m.treats.every((x) => TREATS[x]), name);
    assert.ok(m.beats.some((x) => SQUARE.includes(x)) && m.moods.some((x) => MOODS[x].hands) && m.moods.every((x) => MOODS[x]) && m.shapes.every((x) => SHAPES[x]), name);
  }
});
test("what two of them make of a song is not alike", () => {
  const scores = Array.from({ length: 9 }, (_, i) => write(TRACKS.song, i + 1)), told = new Set(scores.map((s) => s.scenes.map((x) => x.name).join()));
  assert.equal(new Set(scores.map((s) => s.maker)).size, 9); assert.ok(told.size > 5, `${told.size}`); assert.ok(new Set(scores.map((s) => s.tempo)).size > 3); assert.ok(new Set(scores.map((s) => s.shape)).size > 3);
  assert.ok(new Set(scores.flatMap((s) => s.loops.map((l) => l.kit))).size > 12);
});
test("every way of drumming is one: hard hands, feet that are not under them, each stroke once; and each kit has all of it", () => {
  for (const beat of Object.keys(BEATS)) for (let i = 0; i < 40; i++) {
    const kit = Object.keys(KITS)[i % Object.keys(KITS).length], { strokes, late } = breakbeat(random(`${beat}${i}`), kit, [], beat, Object.keys(TREATS)[i % Object.keys(TREATS).length]), hands = strokes.filter((e) => e.hit === "snare" && e.vel === 1), feet = strokes.filter((e) => e.hit === "kick" && e.vel >= 0.7);
    assert.ok(hands.length > 1 && feet.length > 1, `${beat}: ${hands.length} and ${feet.length}`); assert.ok(strokes.every((e) => Number.isInteger(e.at) && e.at >= 0 && e.at < 32 && e.vel > 0 && e.vel <= 1), beat);
    assert.equal(new Set(strokes.map((e) => `${e.at}${e.hit}`)).size, strokes.length, beat); assert.ok(late.every((x) => x >= 0 && x < 0.06));
    const { as = {} } = KITS[kit]; for (const { hit } of strokes) assert.ok(DRUMS[kit].hits[as[hit] ?? hit], `the ${kit} kit has no ${as[hit] ?? hit}`);
    if (SQUARE.includes(beat)) assert.ok(hands.filter((e) => e.at % 8 === 4).length >= 3, beat);
  }
});
test("breaks are breaks: a foot on the one, hands apart from feet, ghosts between, and no two the same", () => {
  const all = Array.from({ length: 60 }, (_, i) => breakbeat(random(i), ["break", "studio", "room", "wood", "steel", "cellar", "tight-heavy"][i % 7]));
  for (const { strokes } of all) { const at = (hit, f) => strokes.filter((e) => e.hit === hit && f(e.vel)).map((e) => e.at), feet = at("kick", () => true), hands = at("snare", (v) => v === 1); assert.ok(feet.includes(0)); assert.equal(hands.length, 4); assert.ok(!feet.some((x) => hands.includes(x))); }
  assert.equal(new Set(all.map((b) => JSON.stringify(b.strokes))).size, all.length);
});
