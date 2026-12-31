import assert from "node:assert/strict";
import test from "node:test";
import { listen } from "../../listen/index.js";
import { CUTTERS, carved, cutting } from "../../make/knife.js";
import { NAMED, plotted } from "../../make/plot.js";
import { found } from "../../make/search.js";
import { write } from "../../make/write.js";
import { random } from "../../players/random.js";
import { shared, whole as unbroken } from "../measure.js";
import { song, whole } from "../tracks.js";

const heard = whole(listen(song({ bars: 48 })));

test("a cut stands on its place and nowhere else", () => {
  for (const name of CUTTERS) for (const long of [2, 4, 8]) for (let k = 0; k < 10; k++) {
    const c = cutting(name, random(`${name}${k}`), 16, long);
    for (const p of c) assert.ok(p.at >= 16 - 1e-6 && p.at + p.long <= 16 + long + 1e-6 && p.long > 0, `${name} ${long}: ${JSON.stringify(p)}`);
    const all = carved(0, 32, [c]);
    for (let i = 1; i < all.length; i++) assert.ok(all[i].at >= all[i - 1].at + all[i - 1].long - 1e-6, `${name}: two at once`);
  }
});

test("each plot ends, comes back to the hook, and is as long as it should be", () => {
  for (const name of NAMED) for (const seconds of [78, 120, 170]) for (let k = 0; k < 6; k++) {
    const row = plotted(name, random(`${name}${k}`), seconds, 1.37), long = row.reduce((s, x) => s + x.bars, 0) * 1.37;
    assert.ok(long > 60 && long < 225, `${name}: ${long} s for ${seconds}`);
    assert.ok(row.filter((x) => x.name === "hook").length > 0 && row.at(-1).name === "out", `${name}: ${row.map((x) => x.name)}`);
  }
});

test("a row of atoms sings what was asked, and prefers neighbours", () => {
  const atom = (id, at, midi) => ({ id, at, n: 12000, midi, loud: -20, struck: 0.5, phrase: 1, first: new Float32Array(8), last: new Float32Array(8) });
  const pool = [atom(0, 0, 60.1), atom(1, 12000, 62), atom(2, 24000, 64), atom(3, 90000, 60), atom(4, 150000, 64), atom(5, 200000, 71)];
  const row = found(pool, [60, 62, 64].map((midi) => ({ long: 0.2, midi })), { keys: { tonic: 0, mode: "major" }, used: new Map(), favour: new Set(), rand: random("x"), luck: 0 });
  assert.deepEqual(row.map(({ a }) => a.id), [0, 1, 2]);
  assert.ok(Math.abs(row[0].tune + 0.1) < 1e-9);
});

test("another seed is another remix, and all have the hook whole", () => {
  const all = [1, 2, 3, 4, 5, 6].map((seed) => write(heard, seed));
  for (const s of all) { console.log(`  ${s.seed}: ${s.bpm} BPM, ${s.plot}; ${s.events.length} events, whole ${unbroken(s).toFixed(2)}, ${(s.frames / 48000).toFixed(0)} s, kits ${s.kits.map((k) => k.name).join(" ")}`); assert.ok(unbroken(s) > 0.25, "one would not know the song"); assert.ok(s.events.every((e) => e.f >= 0 && e.n > 0 && Number.isFinite(e.f + e.n + (e.rate ?? 0) + (e.gain ?? 1) + (e.at ?? 0)))); assert.ok(s.notes.every((n) => n.midi > 26 && n.midi < 54)); }
  assert.equal(new Set(all.map((s) => s.plot)).size, 6);
  for (let i = 1; i < all.length; i++) { const x = shared(all[i - 1], all[i]); console.log(`  ${i} and ${i + 1} share ${x.toFixed(2)}`); assert.ok(x < 0.6); }
});

test("what is banned is not heard, and what is favoured is heard more", () => {
  const plain = write(heard, 3), many = new Map(); for (const [, n, id] of plain.lights) many.set(id, (many.get(id) ?? 0) + n);
  const ban = [...many].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([id]) => id), without = write(heard, 3, { ban });
  assert.ok(without.lights.every(([, , id]) => !ban.includes(id)));
  // Those that are heard least, though they could be.
  const heardFor = (score, ids) => score.lights.reduce((n, [, long, id]) => n + (ids.includes(id) ? long : 0), 0), love = heard.atoms.filter((a) => a.midi !== null && a.part === "voice" && a.n > 7000).sort((a, b) => (many.get(a.id) ?? 0) - (many.get(b.id) ?? 0)).slice(0, 3).map((a) => a.id), fond = write(heard, 3, { favour: love });
  console.log(`  favourites are heard ${(heardFor(fond, love) / 48000).toFixed(1)} s, and ${(heardFor(plain, love) / 48000).toFixed(1)} s if they are none`);
  assert.equal(love.length, 3); assert.ok(heardFor(fond, love) > heardFor(plain, love) + 24000);
});
