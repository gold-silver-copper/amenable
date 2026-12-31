// What has to be true of every program he writes, whatever he was told of the song.
import { test } from "node:test";
import assert from "node:assert/strict";
import { WIDE } from "../../ghost/commits.js";
import { Voice, begin, run } from "../../ghost/kit.js";
import { played, told } from "../../ghost/song.js";
import { marked } from "../../ghost/tokens.js";
import { perform, write } from "../../music/song.js";
import { asked } from "../../players/dsp.js";
import { KITS } from "../../players/drums-kits.js";
import { author } from "../../write/author.js";
import { heardOf } from "../heards.js";

const SONGS = Array.from({ length: 12 }, (_, i) => i), SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];

test("every text of every commit runs, fits the page, changes something, and asks of a kit what it has", () => {
  const wrong = [];
  for (const n of SONGS) for (const seed of SEEDS) {
    const heard = heardOf(n), { title, commits, facts } = author(heard, seed), where = `song ${n} (${heard.bars} bars in ${heard.meter} at ${heard.bpm.toFixed(0)}), ${seed}, ${facts.form}`, seen = new Set();
    if (commits.length < 15 || commits.length > 33) wrong.push(`${where}: ${commits.length} commits`);
    if (!commits[0].text.startsWith(`// ${title}\n`)) wrong.push(`${where}: its first row is not its title`);
    if (new Set(commits.map((c) => c.why)).size < 0.8 * commits.length) wrong.push(`${where}: he says the same again`);
    commits.forEach((c, k) => {
      const at = `${where}, "${c.why}"`;
      if (!c.why || typeof c.why !== "string" || /undefined|NaN/.test(c.why + c.text)) wrong.push(`${at}: says ${c.why}`);
      if (k && c.text === commits[k - 1].text && !c.anew && !c.drop) wrong.push(`${at}: nothing is changed`);
      for (const [i, row] of c.text.split("\n").entries()) if (row.length > WIDE && !seen.has(row)) { seen.add(row); wrong.push(`${at}, row ${i + 1} has ${row.length} letters: ${row}`); }
      begin();
      try {
        const { names, sites } = run(c.text);
        if (!sites.length) { marked(c.text); wrong.push(`${at}: nothing in it can be lit`); }
        for (const [name, x] of Object.entries(names)) if (x instanceof Voice && x.who === "drums") for (const { what } of x.drums) if (!(what in KITS[x.args[0]].hits)) wrong.push(`${at}: ${name}, a ${x.args[0]} kit, has no ${what}`);
      } catch (e) { wrong.push(`${at}, row ${e.row}: ${e.message}\n${c.text.split("\n").slice(Math.max(0, e.row - 3), e.row + 2).join("\n")}`); }
    });
  }
  assert.ok(!wrong.length, `${wrong.length} wrong\n${wrong.slice(0, 40).join("\n")}`);
});

test("every program is a remix: long enough, loud and quiet, never silent for long, most of it out of the song, and no bass under what one hears", () => {
  const wrong = [];
  for (const n of SONGS) for (const seed of [...SEEDS, 9, 10, 11, 12]) {
    const heard = heardOf(n), what = author(heard, seed), where = `song ${n}, ${seed}, ${what.facts.form}`;
    let score, made;
    try { made = write(() => told(what), "x"); score = perform(made); } catch (e) { wrong.push(`${where}: ${e.message}`); continue; }
    const seconds = score.sounding / 48000;
    if (!(seconds > (heard.seconds < 75 ? 40 : 60) && seconds < 235)) wrong.push(`${where}: ${seconds.toFixed(0)} s of a song of ${heard.seconds.toFixed(0)}`);
    const tape = score.events.filter((e) => e.tape?.song), covered = new Uint8Array(Math.ceil(seconds * 10)), any = new Uint8Array(covered.length);
    for (const e of score.events) for (let i = Math.floor(e.f / 4800); i <= (e.f + e.n) / 4800 && i < any.length; i++) { any[i] = 1; if (e.tape?.song) covered[i] = 1; }
    const share = covered.reduce((a, b) => a + b, 0) / covered.length; if (share < 0.7) wrong.push(`${where}: only ${(100 * share).toFixed(0)}% has the song in it`);
    score.sections.forEach((s, k) => { if (!score.events.some((e) => e.f < s.f + s.n && e.f + e.n > s.f)) wrong.push(`${where}: nobody plays in "${what.commits[k].why}"`); });
    let hole = 0, longest = 0, late = 0; any.forEach((x, i) => { hole = x ? 0 : hole + 1; if (hole > longest) { longest = hole; late = i; } }); if (longest > 28) { const k = score.sections.findLastIndex((s) => s.f <= late * 4800); wrong.push(`${where}: silent for ${longest / 10} s in "${what.commits[k].why}", the last of ${what.commits.slice(Math.max(0, k - 2), k + 1).map((c) => `${c.why} (${c.bars})`).join(", ")}\n${what.commits[k].text}`); }
    for (const e of tape) { const last = (2 * (heard.beats.length - heard.first)) / 2, from = e.from / e.tape.each, to = from + e.n / score.perBeat / (e.slow ?? 1) / e.tape.each; if (from < -heard.first - 0.1 || to > last + 2 * heard.meter) { wrong.push(`${where}: the tape is played from beat ${from.toFixed(1)} to ${to.toFixed(1)}, and it has ${last}`); break; } }
    const heats = score.sections.map((s) => s.heat); if (!(Math.max(...heats) >= 0.99 && Math.min(...heats) <= 0.5)) wrong.push(`${where}: no contrast`);
    const lows = score.events.filter((e) => ["reese", "sub808", "acid"].includes(asked.get(made.players[score.players[e.p]].make)?.name)).map((e) => e.midi); if (lows.length && Math.min(...lows) < 28) wrong.push(`${where}: a bass at ${Math.min(...lows)}`);
    const { view } = played(what), light = JSON.parse(view.light); if (!light.marks.length || !view.cuts.length) wrong.push(`${where}: nothing of it can be shown`);
  }
  assert.ok(!wrong.length, `${wrong.length} wrong\n${wrong.slice(0, 40).join("\n")}`);
});

test("the same seed writes the same, and another writes another remix: in form, tempo, drums and what it says", () => {
  for (const n of SONGS) {
    const heard = heardOf(n), all = [1, 2, 3, 4].map((s) => author(heard, s));
    assert.deepEqual(author(heard, 2), all[1]);
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [all[i - 1], all[i]], rows = new Set(a.commits.flatMap((c) => c.text.split("\n")).filter((r) => r.length > 14)), own = [...new Set(b.commits.flatMap((c) => c.text.split("\n")).filter((r) => r.length > 14))];
      assert.notEqual(a.facts.form, b.facts.form); assert.notEqual(a.facts.kits[0], b.facts.kits[0]); assert.notEqual(a.title, b.title);
      const shared = own.filter((r) => rows.has(r)).length / own.length; assert.ok(shared < 0.4, `song ${n}: ${(100 * shared).toFixed(0)}% of the rows of ${i + 1} stand in ${i}`);
    }
  }
});

test("in a drop who sings, what lies under him and the bass are at the same bars of the song", () => {
  const wrong = [];
  for (const n of SONGS) for (const seed of SEEDS) {
    const heard = heardOf(n), what = author(heard, seed), score = perform(write(() => told(what), "x")), per = score.perBeat * heard.meter;
    if (heard.bars < 24) continue;
    score.sections.forEach((s, k) => {
      if (s.heat < 0.9) return;
      const own = (part) => score.events.filter((e) => e.tape?.song === part && e.f < s.f + s.n && e.f + e.n > s.f), beds = own("bed"), voices = own("voice");
      for (let b = 0; b < s.bars; b++) {
        const at = s.f + b * per, on = (all) => all.filter((e) => e.f < at + per && e.f + e.n > at).map((e) => (e.from + Math.max(0, at - e.f) / score.perBeat) / heard.meter), [bed] = on(beds), some = on(voices);
        if (bed !== undefined && some.length && !some.some((v) => Math.abs(v - bed) < 2.1)) { wrong.push(`song ${n}, ${seed}, "${what.commits[k].why}", bar ${b}: the bed is at ${bed.toFixed(1)}, the voice at ${some.map((x) => x.toFixed(1)).join(" ")}`); return; }
      }
    });
  }
  assert.ok(!wrong.length, `${wrong.length} wrong\n${wrong.slice(0, 25).join("\n")}`);
});
