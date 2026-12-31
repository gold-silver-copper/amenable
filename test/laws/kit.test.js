// The words a program has for the song's tape, and that whoever types them wrong is told where.
import { test } from "node:test";
import assert from "node:assert/strict";
import { begin, run } from "../../ghost/kit.js";
import { held, resumed, written } from "../../ghost/timeline.js";
import { marked } from "../../ghost/tokens.js";

const line = (text, name = "a") => { begin(); const { events, len } = run(text).names[name].line(0, 4); return { len: Number(len), events: events.map((e) => ({ at: Number(e.at), dur: Number(e.dur), from: e.from, ...(e.rev && { rev: true }), ...(e.up && { up: e.up }), ...(e.slow !== 1 && { slow: e.slow }) })) }; };

test("a bar of the song is where it is counted from, in fours, in threes, and where one of its beats is two of ours", () => {
  assert.equal(run("const x = bar(3)").names.x, 16); assert.equal(run("const meter = 3\nconst x = bar(3)").names.x, 12); assert.equal(run("const each = 2\nconst x = bar(3)").names.x, 32);
});
test("pieces of the tape last as long as they say, from where they say", () => {
  assert.deepEqual(line('const hook = bar(2)\nconst a = tape("voice").play(run(hook, 6), from(hook, [2, slice(3, { back: true })]))'), { len: 4, events: [{ at: 0, dur: 3, from: 4 }, { at: 3, dur: 0.5, from: 5 }, { at: 3.5, dur: 0.5, from: 5.5, rev: true }] });
  assert.deepEqual(line("const a = tape().play([slice(4, { times: 2, climb: 12 }), null])"), { len: 1, events: [{ at: 0, dur: 0.25, from: 2 }, { at: 0.25, dur: 0.25, from: 2, up: 6 }] });
  for (const [what, long] of [["zoom(8, { long: 8 })", 4], ["zoom(8, { long: 16, first: 4, up: 12 })", 8], ["stagger(8, { steps: 3, long: 8 })", 4], ["nothing(8)", 4], ["brake(8, 8)", 4], ["spin(8)", 2], ["from(4, [0, zoom(2, { long: 2 }), ...nothing(5)])", 4]]) assert.equal(line(`const a = tape().play(${what})`).len, long, what);
});
test("marks change nothing of what a program comes to", () => {
  const text = 'const hook = bar(2)\nconst cut = (at, times = 4) =>\n  slice(at, { times })\nconst a = tape("bed", { up: 2 })\n  .play(\n    from(hook + 8, [0, 0, cut(2), 3, cut(4, 8), 5, ...nothing(2)]),\n    [1, 2].map(n => cut(n)),\n  )';
  const with_ = line(text), { code } = marked(text); assert.equal(code.split("\n").length, text.split("\n").length); assert.equal(with_.len, 5); assert.equal(with_.events.length, 3 + 4 + 8 + 1 + 8);
});
test("what is wrong is told with its row, and chance is not to be had", () => {
  const says = (text, what, row) => assert.throws(() => run(text), (e) => { assert.match(e.message, what); assert.equal(e.row, row, e.message); return true; });
  says('const a = 1\nconst b = tape("voice")\n  .plya(3)', /plya/, 3); says("const a = 1\nconst b = (2 +\nconst c = 3", /./, 2); says('const a = 1\n\nconst b = tape("voice").play("x")', /tape is played/, 3);
  says("const a = Math.random()", /Math\.random/, 1); says("const a = tape().play(slice(1, { times: 1000 }))", /256/, 1); says("const a = tape().play(slice(1, { slow: 0 }))", /slowed/, 1); says("const x = from(3, 4)", /from wants/, 1); says("const x = nobody", /nobody/, 1);
});
test("somebody's own hand: the ghost waits, what is typed is heard, and he goes on where he was", () => {
  const story = [0, 4, 8, 12].map((bar, i) => ({ bar, bars: 4, why: `w${i}`, text: `// ${i}` })), wait = held(story, 6);
  assert.deepEqual(wait.map((c) => [c.bar, c.bars]), [[0, 4], [4, 66]]);
  const own = written(wait, 9, { text: "// you", why: "you: x" }); assert.deepEqual(own.map((c) => [c.bar, c.bars]), [[0, 4], [4, 5], [9, 64]]);
  assert.deepEqual(resumed(own, 15, story, 1, "you: x").map((c) => [c.bar, c.bars, c.why]), [[0, 4, "w0"], [4, 5, "w1"], [9, 6, "you: x"], [15, 1, 'revert "you: x"'], [16, 4, "w2"], [20, 4, "w3"]]);
});
