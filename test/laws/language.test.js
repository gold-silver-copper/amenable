// Whatever is grown, changed or crossed is a remix, of any song.
import test from "node:test";
import assert from "node:assert/strict";
import { CHANGES, put, say, size } from "../../breed/language.js";
import { LANG, PARTS, PRIOR, free, strokes } from "../../breed/words.js";
import { express, tryOf } from "../../breed/score.js";
import { read } from "../../breed/critic.js";
import { child, one } from "../../breed/search.js";
import { listen } from "../../song/listen.js";
import { random } from "../../sound/random.js";
import { song, waltz, weather } from "../tracks.js";

const heard = [song(), waltz(), weather(16)].map((x) => listen(x)), trees = Array.from({ length: 150 }, (_, i) => LANG.grow("Remix", random(`tree ${i}`), i % 2 ? PRIOR : null));

test("what is grown has its type, and ends", () => { for (const t of trees) { assert.equal(LANG.wrong("Remix", t), ""); assert.ok(size(t) < 900, `${size(t)} words`); } });
test("what is changed or crossed still has it, and most changes change something", () => {
  let changed = 0, many = 0;
  trees.forEach((t, i) => { for (const [name, change] of Object.entries(CHANGES)) { const y = change(LANG, "Remix", t, random(`${name} ${i}`), { free: () => true, likes: PRIOR, other: trees[(i + 7) % trees.length] }); assert.equal(LANG.wrong("Remix", y), "", name); many++; changed += say(y) !== say(t); } });
  assert.ok(changed / many > 0.7, `${changed} of ${many}`);
});
test("what is locked stays as it is", () => {
  for (const [part, slots] of Object.entries(PARTS)) for (let i = 0; i < 12; i++) {
    const x = child({ tree: trees[i] }, random(`lock ${part} ${i}`), { other: { tree: trees[i + 20] }, locked: [part], times: 6 }).tree, y = CHANGES.mix(LANG, "Remix", x, random(i), { free: free([part]), other: trees[i + 30] });
    for (const k of slots) assert.deepEqual(y[k], trees[i][k], part);
    assert.equal(y[1], trees[i][1]);
  }
});
test("every tree is a track for every song: in its length, in order, from places that are there", (t) => {
  const seconds = [];
  heard.forEach((h) => trees.forEach((tree) => {
    const s = express(tree, h); seconds.push(s.seconds);
    assert.ok(s.seconds >= 60 && s.seconds <= 240, `${s.seconds} s`);
    assert.ok(s.scenes.some((x) => x.kind === "drop"));
    for (const c of s.cuts) assert.ok(c.at >= 0 && c.len > 0 && c.at + c.len <= s.long + 1e-6 && Number.isFinite(c.src), JSON.stringify(c));
    for (const e of s.strokes) assert.ok(e.at >= 0 && e.vel > 0 && e.vel <= 1.001 && Number.isFinite(e.at), JSON.stringify(e));
    for (const b of s.basses) assert.ok(b.midi >= 28 && b.midi <= 64 && b.len > 0, JSON.stringify(b));
    const [a, b] = tryOf(s); assert.equal(b - a, 8 * s.n); assert.ok(b <= s.long);
    const r = read(s, h, tree); assert.ok(r.quality > 0 && r.quality <= 1); for (const k of ["dense", "dark", "chopped", "sung", "lift"]) assert.ok(r[k] >= 0 && r[k] <= 1, `${k} ${r[k]}`);
  }));
  t.diagnostic(`tracks of ${Math.min(...seconds).toFixed(0)} to ${Math.max(...seconds).toFixed(0)} s`);
});
test("the same tree is the same score", () => { assert.deepEqual(JSON.stringify(express(trees[3], heard[0])), JSON.stringify(express(trees[3], heard[0]))); });
test("most of what is grown is fit to be heard, and most children are no worse than half their parents", (t) => {
  const read_ = trees.filter((_, i) => i % 2).map((x) => one(x, heard[0])), good = read_.filter((x) => x.quality > 0.35).length;
  let kept = 0; read_.forEach((x, i) => { const y = one(child(x, random(`c ${i}`)).tree, heard[0]); kept += y.quality > 0.6 * x.quality; });
  t.diagnostic(`${good} of ${read_.length} read well; ${kept} children hold; by goods ${JSON.stringify(Object.fromEntries(Object.keys(read_[0].read.goods).map((k) => [k, +(read_.reduce((s, x) => s + x.read.goods[k], 0) / read_.length).toFixed(2)])))}; behaviours ${["dense", "dark", "chopped", "sung", "lift"].map((k) => { const v = read_.map((x) => x.read[k]).sort((a, b) => a - b); return `${k} ${v[7].toFixed(2)}..${v[37].toFixed(2)}..${v[67].toFixed(2)}`; }).join(", ")}`);
  assert.ok(good > 0.5 * read_.length); assert.ok(kept > 0.75 * read_.length);
});
test("a beat keeps its one, and none has strokes outside its two bars", () => {
  for (const n of [16, 12]) for (let i = 0; i < 60; i++) { const s = strokes(LANG.grow("Beat", random(`beat ${i}`)), n, []); assert.ok(s.length > 3); for (const e of s) assert.ok(e.at >= 0 && e.at < 2 * n, JSON.stringify(e)); }
});
test("a part that is put somewhere is there, and nothing else has moved", () => { const x = put(trees[0], [1], "far"); assert.equal(x[1], "far"); assert.deepEqual(x.slice(2), trees[0].slice(2)); });
