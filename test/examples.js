// node test/examples.js OUT SONG...: remixes of songs, as files, with their programs and their numbers. A SONG is one of the made-up ones of tracks.js
// (`made:song`, `made:waltz`, `made:drift`), or one of Lantern's whose score is known (`trap/2`, with LANTERN the folder it lies in): of that it is said
// too how well its beat, its bars and its key were heard. With `net` in NET the voice and the drums are taken apart by the net; `SEEDS` is how many of each.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { wav } from "../engine/wav.js";
import { author, onReel, prepared, rendered } from "../remix.js";
import { clicks, measured, row, tenths, lufs, whose } from "./measure.js";
import * as TRACKS from "./tracks.js";

const [out, ...names] = process.argv.slice(2), seeds = Number(process.env.SEEDS ?? 2), folder = process.env.LANTERN, from = (file) => import(pathToFileURL(resolve(folder, file)));
mkdirSync(out, { recursive: true });
async function songOf(name) {
  if (name.startsWith("made:")) return { ...{ song: () => TRACKS.song({ bpm: 128, bars: 64 }), waltz: () => TRACKS.waltz(156, 90), drift: () => TRACKS.song({ bpm: 92, to: 99, bars: 40 }), long: () => TRACKS.song({ bpm: 133, bars: 280 }), jingle: () => TRACKS.song({ bpm: 140, bars: 20 }) }[name.slice(5)]() };
  const [genre, number] = name.split("/"), { default: exported } = await from(`songs/${genre}.js`), { perform, readKey, write } = await from("music/song.js"), { Renderer } = await from("engine/render.js"), made = write(exported, name), score = perform(made), l = new Float32Array(score.frames), r = new Float32Array(score.frames);
  new Renderer(score, made).fill(l, r);
  return { l, r, known: { score, key: readKey(made.key), named: made.key } };
}
/** How near what was heard is to what is known. */
function heardWell({ score, key, named }, heard) {
  const meter = score.meter ?? 4, beats = [], near = (all, x) => { let a = 0, b = all.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (all[m] <= x) a = m; else b = m; } return Math.abs(all[a] - x) < Math.abs(all[b] - x) ? a : b; };
  for (let b = 0; b < score.bars; b++) for (let k = 0; k < meter; k++) beats.push({ f: score.at[b] + ((score.at[b + 1] - score.at[b]) * k) / meter, one: !k });
  const own = heard.beats, off = beats.map(({ f }) => Math.abs(own[near(own, f)] - f) / 48).sort((a, b) => a - b), ones = beats.filter((b) => b.one), right = ones.filter(({ f }) => { const k = near(own, f); return Math.abs(own[k] - f) < 2400 && (((k - heard.first) % heard.meter) + heard.meter) % heard.meter === 0; }).length / ones.length;
  return `BEAT ${score.bpm} in ${meter} heard as ${heard.bpm.toFixed(1)} in ${heard.meter} (x${(heard.bpm / score.bpm).toFixed(2)}): off ${off[off.length >> 1].toFixed(0)} ms, 90% within ${off[Math.floor(0.9 * off.length)].toFixed(0)}; ones right ${(100 * right).toFixed(0)}% | KEY ${named} heard as ${["c", "c#", "d", "eb", "e", "f", "f#", "g", "g#", "a", "bb", "b"][heard.key.tonic]} ${heard.key.mode}`;
}
const net = process.env.NET ? await (await import("./net.js")).net() : null;
for (const name of names) {
  try {
    const id = name.replace(/[:/]/g, "-"), song = await songOf(name), seconds = song.l.length / 48000;
    let t = performance.now();
    const parts = net && await (await import("../hear/parts.js")).apart(song, net), took = { net: (performance.now() - t) / 1000 }, own = parts && { voice: { l: parts.vl, r: parts.vr }, drums: { l: parts.dl, r: parts.dr }, grain: (await import("../hear/parts.js")).GRAIN };
    t = performance.now(); const { tape, heard } = prepared(song, own), reel = onReel(tape, heard); took.ear = (performance.now() - t) / 1000;
    console.log(`\n==== ${name}: ${seconds.toFixed(0)} s, ${lufs(tenths(song.l, song.r)).toFixed(1)} LUFS, jumps ${(clicks(song.l) / seconds).toFixed(1)}/s; ${net ? `the net ${took.net.toFixed(0)} s, ` : ""}listened for ${took.ear.toFixed(1)} s; somebody sings ${heard.somebody.toFixed(2)}, ${heard.bars} bars of ${heard.meter} at ${heard.bpm.toFixed(1)}, tuned ${heard.tuning.toFixed(2)}, gains ${Object.entries(heard.gains).map(([k, x]) => `${k} ${x.toFixed(2)}`).join(" ")}`);
    if (song.known) console.log(heardWell(song.known, heard));
    console.log(`PLACES ${Object.entries(heard.places).map(([k, p]) => `${k} ${p.bar}@${heard.each[p.bar - 1].from.toFixed(0)}s`).join(", ")}`);
    for (let seed = 1; seed <= seeds; seed++) {
      t = performance.now();
      const what = author(heard, seed), { l, r, score } = rendered(what, seed, reel), work = (performance.now() - t) / 1000, { facts } = what;
      console.log(`-- ${name} ${seed} "${what.title}" ${facts.form}: ${facts.bpm} BPM each ${facts.each} up ${facts.up}, ${facts.kits.join("+")}, ${facts.bass}; ${(l.length / 48000).toFixed(0)} s, ${what.commits.length} commits, made in ${work.toFixed(1)} s`);
      console.log(`   ${row(measured(l, r, score, heard.meter))}`);
      if (seed === 1) console.log(`   WHO hot/still ${JSON.stringify(whose(score, reel))}`);
      const all = tenths(l, r); console.log(`   ${score.sections.map((s, k) => `${what.commits[k].drop ? "+" : ""}${lufs(all, Math.floor(s.f / 4800), Math.floor((s.f + s.n) / 4800)).toFixed(0)}`).join(" ")}`);
      writeFileSync(`${out}/${id}-${seed}.wav`, new Uint8Array(wav([[l, r]], 48000)));
      writeFileSync(`${out}/${id}-${seed}.txt`, what.commits.map((c) => `#### bar ${c.bar}, ${c.bars} bars${c.drop ? ", drop" : ""}: ${c.why}\n${c.text}`).join("\n\n"));
    }
  } catch (e) { console.log(`FAILED ${name}: ${e.stack}`); process.exitCode = 1; }
}
