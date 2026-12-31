// Whole songs of Lantern's (its source in the folder that is named), which nobody wrote for this test, and all that is known of them: when each beat is, who leads and who drums. So the parts can be had
// without a net, and what was heard can be held against what is there.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const RATE = 48000;
/** `{ song, parts, beats (seconds), meter, bpm, key, name }`; kept in out/songs, for it takes a minute. */
export async function lantern(folder, genre, number, kept = "out/songs") {
  const name = `${genre}-${number}`, file = `${kept}/${name}`;
  if (existsSync(`${file}.json`)) { const told = JSON.parse(readFileSync(`${file}.json`)), b = readFileSync(`${file}.f32`), all = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), n = told.frames, row = (k) => all.subarray(k * n, (k + 1) * n); return { ...told, song: { l: row(0), r: row(1) }, parts: { voice: { l: row(2), r: row(3) }, drums: { l: row(4), r: row(5) } } }; }
  const from = (f) => import(pathToFileURL(resolve(folder, f))), { default: exported } = await from(`songs/${genre}.js`), { perform, write } = await from("music/song.js"), { Renderer } = await from("engine/render.js");
  const made = write(exported, `${genre}/${number}`), score = perform(made), sung = score.players.findIndex((p) => /^(tune|lead|voice|sings|air|melody|talk|top|first)$/.test(p)), drums = new Set(score.players.map((p, i) => [p, i]).filter(([p]) => made.players[p].drums).map(([, i]) => i));
  // (Six minutes at most: it is a test, not a concert.)
  const n = Math.min(score.frames, 330 * RATE), sound = (events) => { const r = new Renderer({ ...score, events }, made), l = new Float32Array(n), x = new Float32Array(n); for (let f = 0; f < n; f += RATE) r.fill(l.subarray(f, Math.min(n, f + RATE)), x.subarray(f, Math.min(n, f + RATE))); return [l, x]; };
  const rows = [...sound(score.events), ...sound(score.events.filter((e) => e.p === sung)), ...sound(score.events.filter((e) => drums.has(e.p)))], beats = [];
  for (let b = 0; b < score.bars; b++) for (let k = 0; k < score.meter; k++) beats.push({ at: (score.at[b] + ((score.at[b + 1] - score.at[b]) * k) / score.meter) / RATE, one: k === 0 });
  const told = { name, frames: n, beats: beats.filter((b) => b.at < n / RATE), meter: score.meter, bpm: score.bpm, key: made.key, lead: score.players[sung] ?? null }, all = new Float32Array(6 * n);
  rows.forEach((x, k) => all.set(x, k * n)); mkdirSync(kept, { recursive: true }); writeFileSync(`${file}.f32`, Buffer.from(all.buffer)); writeFileSync(`${file}.json`, JSON.stringify(told));
  return lantern(folder, genre, number, kept);
}
if (process.argv[1]?.endsWith("lantern.js")) { const [folder, genre, number] = process.argv.slice(2), x = await lantern(folder, genre, number); console.log(`${x.name}: ${x.bpm} BPM in ${x.meter}, ${x.key}, ${(x.frames / RATE).toFixed(0)} s, lead ${x.lead}`); }
