// node judge/run.js ENTRY(s, by commas: folder) LANTERN "genre n" SEEDS OUT: each entry's remixes of a song, and what the judge measures of them.
import { mkdirSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { net } from "../test/net.js";
import { GRAIN, apart } from "../remix/parts.js";
import { known, looks, pace, sound, unlike } from "./ear.js";
const [entries, lantern, what, seeds = "3", out = "out"] = process.argv.slice(2), at = (folder, file) => import(pathToFileURL(resolve(folder, file))), RATE = 48000;
async function lanternSong(what) {
  const [genre, n] = what.split(" "), { default: exported } = await at(lantern, `songs/${genre}.js`), { perform, write } = await at(lantern, "music/song.js"), { Renderer } = await at(lantern, "engine/render.js"), made = write(exported, `${genre}/${n}`), score = perform(made), r = new Renderer(score, made), l = new Float32Array(score.frames), x = new Float32Array(score.frames);
  for (let f = 0; f < l.length; f += RATE) r.fill(l.subarray(f, Math.min(l.length, f + RATE)), x.subarray(f, Math.min(l.length, f + RATE)));
  return { l, r: x };
}
const wav = ({ l, r }) => { const b = Buffer.alloc(44 + 4 * l.length); b.write("RIFF", 0); b.writeUInt32LE(36 + 4 * l.length, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(4 * RATE, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(4 * l.length, 40); for (let i = 0; i < l.length; i++) { b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(32767 * (l[i] || 0)))), 44 + 4 * i); b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(32767 * (r[i] || 0)))), 46 + 4 * i); } return b; };
const f = (x, d = 2) => Number(x).toFixed(d);
const song = await lanternSong(what), other = await lanternSong(what.startsWith("baroque") ? "trap 7" : "baroque 7"), told = looks(song), not = looks(other), p = await apart({ l: song.l.slice(), r: song.r.slice() }, await net()), float = (x) => Float32Array.from(x, (y) => y * GRAIN), parts = { voice: { l: float(p.vl), r: float(p.vr) }, drums: { l: float(p.dl), r: float(p.dr) } };
mkdirSync(out, { recursive: true });
const rows = [], say = (who, seed, x, seconds, notes = "") => { const look = looks(x), s = sound(x), k = known(look, told), o = known(look, not), b = pace(x); rows.push({ song: what, who, seed, took: seconds, ...s, like: k.like, over: k.like - o.like, top: k.top, bpm: b.bpm, sure: b.sure, notes }); console.log(`JUDGE ${what} | ${who} ${seed} | ${f(s.seconds, 0)} s in ${f(seconds, 0)} s | song ${f(k.like)} (over another ${f(k.like - o.like)}) | ${f(b.bpm, 0)} BPM sure ${f(b.sure)} | loud ${f(s.loud, 1)} peak ${f(s.peak, 1)} range ${f(s.range, 1)} | clicks ${s.clicks} hole ${f(s.hole, 1)} bad ${s.bad} full ${s.full} | ${String(notes).replaceAll("\n", "; ").slice(0, 160)}`); return look; };
// What a judge must see: the song as it is, another song, and one with faults that are put in.
say("(the song)", 0, song, 0); say("(another)", 0, other, 0);
{ const x = { l: song.l.slice(), r: song.r.slice() }; for (let i = 0; i < 25; i++) x.l[RATE * (3 + 3 * i)] += 0.7; x.l.fill(0, 40 * RATE, 42 * RATE); x.r.fill(0, 40 * RATE, 42 * RATE); say("(faulty)", 0, x, 0); }
for (const folder of entries.split(",")) {
  const who = basename(resolve(folder)); let mark = 0; for (let i = 0; i < song.l.length; i += 101) mark += song.l[i];
  try {
    const { remix } = await at(folder, "bakeoff.js"), all = [];
    for (let seed = 1; seed <= Number(seeds); seed++) {
      const t = performance.now(), x = await remix(song, { parts, seed }), took = (performance.now() - t) / 1000;
      all.push(say(who, seed, x, took, x.notes)); writeFileSync(`${out}/${what.replace(" ", "-")} ${who} ${seed}.wav`, wav(x));
      if (seed === 1) { const y = await remix(song, { parts, seed }); let d = x.l.length === y.l.length ? 0 : 9; for (let i = 0; i < x.l.length && d < 9; i += 11) d = Math.max(d, Math.abs(x.l[i] - y.l[i])); console.log(`JUDGE ${what} | ${who} | the same again: ${d < 1e-4}`); }
    }
    const pairs = all.flatMap((a, i) => all.slice(i + 1).map((b) => unlike(a, b))); console.log(`JUDGE ${what} | ${who} | seeds unlike by ${pairs.map((x) => f(x)).join(" ")}`); rows.push({ song: what, who, unlike: pairs });
    let after = 0; for (let i = 0; i < song.l.length; i += 101) after += song.l[i]; if (after !== mark) console.log(`JUDGE ${what} | ${who} | CHANGED WHAT IT WAS GIVEN`);
    const bare = await remix(song, { parts: null, seed: 1 }); say(`${who} without parts`, 1, bare, 0);
  } catch (e) { console.log(`JUDGE ${what} | ${who} | FAILS ${e?.stack ?? e}`); rows.push({ song: what, who, fails: String(e) }); }
}
writeFileSync(`${out}/${what.replace(" ", "-")}.json`, JSON.stringify(rows)); process.exit(0);
