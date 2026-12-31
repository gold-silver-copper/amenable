// The critic hears what is wrong with a remix, when something is, and says which it is.
import test from "node:test";
import assert from "node:assert/strict";
import { listenTo } from "../../breed/critic.js";
import { Archive, Bench, child, one, search, unassisted } from "../../breed/search.js";
import { LANG, PRIOR } from "../../breed/words.js";
import { Taste } from "../../breed/taste.js";
import { Breeder } from "../../breed/litter.js";
import { listen } from "../../song/listen.js";
import { random } from "../../sound/random.js";
import { song, waltz } from "../tracks.js";
import { PLANTED } from "../planted.js";

const bench = (() => { const x = song({ bpm: 118 }); return new Bench(x, null, listen(x)); })(), archive = search(bench.heard, { seed: 3, budget: 300 }), all = archive.corners(14).map((x) => ({ x, tried: bench.tried(x.tree) })), good = all.filter(({ tried }) => tried.judged.quality > 0.6).slice(0, 6);
const other = (() => { const x = waltz(140); return { l: x.l, r: x.r }; })();

test("what the search gives sounds, and the numbers are said", (t) => { for (const { tried: { judged } } of good) t.diagnostic(`${judged.quality.toFixed(2)} ${judged.said || "well"} ${JSON.stringify(Object.fromEntries(Object.entries(judged.seen).map(([k, v]) => [k, +v.toFixed(2)])))}`); t.diagnostic(`${all.filter(({ tried }) => tried.judged.quality > 0.6).length} of ${all.length} pass`); assert.equal(good.length, 6); });
for (const [name, spoil] of Object.entries(PLANTED)) test(`he hears it: ${name}`, (t) => {
  let heard = 0; const said = [];
  for (const { tried } of good) { const { l, r, score, span, judged } = tried, bad = spoil({ l, r, meters: { voice: new Float32Array(300).fill(0.05), band: new Float32Array(300).fill(0.05), drums: new Float32Array(300).fill(0.1), low: new Float32Array(300).fill(0.05) } }, score.pace.step, score.n, { l: Float32Array.from(l, (_, i) => other.l[i % other.l.length] * 2), r: Float32Array.from(r, (_, i) => other.r[i % other.r.length] * 2) }), now = listenTo(bad, score, span, bench.cloth(score)); heard += now.quality < 0.75 * judged.quality; said.push(`${judged.quality.toFixed(2)}>${now.quality.toFixed(2)} ${now.worst}`); }
  t.diagnostic(said.join("; ")); assert.ok(heard >= 5, `${heard} of 6`);
});
test("an archive keeps the best of each kind", () => { const a = new Archive(), x = one(LANG.grow("Remix", random(1), PRIOR), bench.heard); assert.ok(a.add({ ...x, quality: 0.5 })); assert.ok(!a.add({ ...x, quality: 0.4 })); assert.ok(a.add({ ...x, quality: 0.6 })); assert.equal(a.cells.size, 1); });
test("he who keeps what is dense and throws out what is not is given what is dense", () => {
  const taste = new Taste(), rand = random("he"), all = Array.from({ length: 160 }, (_, i) => one(LANG.grow("Remix", random(`t ${i}`), PRIOR), bench.heard));
  for (let turn = 0; turn < 8; turn++) { const four = Array.from({ length: 4 }, () => rand.pick(all.slice(0, 100))).sort((a, b) => b.read.dense - a.read.dense); taste.learn(four, four.slice(0, 2)); }
  const rest = all.slice(100), mean = (x) => x.reduce((s, y) => s + y.read.dense, 0) / x.length, first = [...rest].sort((a, b) => taste.fire(b) - taste.fire(a)).slice(0, 15); assert.ok(mean(first) > mean(rest) + 0.05, `${mean(first)} against ${mean(rest)}`);
  const again = Taste.from(JSON.stringify(taste)); assert.ok(Math.abs(again.fire(all[0]) - taste.fire(all[0])) < 0.02); assert.equal(Taste.from("{broken").many, 0); assert.ok(Object.values(taste.likes).every((v) => v > 0 && Number.isFinite(v)));
});
test("a litter goes together, comes of whom he kept, and holds what he locked", () => {
  const b = new Breeder(bench, new Taste(), 5), litter = (how) => { const out = []; const work = b.next(how); for (;;) { const { done, value } = work.next(); if (done) return out; if (value?.ready) out.push(value.ready); } }, one_ = litter({});
  assert.equal(one_.length, 4); assert.equal(new Set(one_.map((x) => x.sound.l.length)).size, 1); assert.equal(new Set(one_.map((x) => x.id)).size, 4);
  const kept = [one_[1], one_[2]], two = litter({ kept, thrown: [one_[0]] }); assert.equal(new Set([...one_, ...two].map((x) => x.sound.l.length)).size, 1); assert.ok(two.filter((x) => x.from.length).every((x) => x.from.every((p) => kept.includes(p)))); assert.ok(two.some((x) => x.from.length)); assert.equal(two.filter((x) => !x.from.length).length <= 1, true);
  const three = litter({ kept: [two[0]], locked: ["drums", "form"] }); for (const x of three) for (const k of [3, 4, 10, 11, 18]) assert.deepEqual(x.tree[k], two[0].tree[k]);
});
test("a run nobody listens to can be stopped anywhere, for it is done a little at a time", () => { const work = unassisted(bench, 2); let many = 0; for (; many < 12; many++) if (work.next().done) break; assert.ok(many > 8); assert.ok(child); });
