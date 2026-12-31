// node test/calibrate.js LANTERN GENRE NUMBER MANY: grows so many remixes of a song blind, renders and listens to them, and writes down their signs and what the critic said, into out/calibrate.
// node test/calibrate.js: from all that is written there, what each sign is worth (a ridge), how well that foretells songs it was not told of, and breed/eye-knows.js as it should be.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { Bench } from "../breed/search.js";
import { LANG, PRIOR } from "../breed/words.js";
import { express } from "../breed/score.js";
import { expected, signs } from "../breed/eye.js";
import { read } from "../breed/critic.js";
import { listen } from "../song/listen.js";
import { random } from "../sound/random.js";
import { lantern } from "./lantern.js";

const OUT = "out/calibrate", [folder, genre, number, many = "120"] = process.argv.slice(2); mkdirSync(OUT, { recursive: true });
if (folder) {
  const { name, song, parts } = await lantern(folder, genre, number), bench = new Bench(song, parts, listen(song, parts)), rand = random(`calibrate ${name}`), rows = [];
  // (Pace and pitch are taken in turns, so that the song need not be laid anew for each.)
  const trees = Array.from({ length: Number(many) }, () => LANG.grow("Remix", rand, PRIOR)).sort((a, b) => (a[1] + a[2] < b[1] + b[2] ? -1 : 1));
  for (const tree of trees) { const { judged, score } = bench.tried(tree); rows.push({ signs: signs(score, bench.heard), read: read(score, bench.heard, tree).quality, heard: judged.quality, worst: judged.worst, goods: judged.goods }); }
  writeFileSync(`${OUT}/${name}.json`, JSON.stringify(rows)); const w = {}; for (const r of rows) if (r.heard < 0.5) w[r.worst] = (w[r.worst] ?? 0) + 1;
  console.log(`${name}: ${rows.length} heard, ${rows.filter((r) => r.heard < 0.5).length} of them bad: ${JSON.stringify(w)}`); process.exit(0);
}
const songs = readdirSync(OUT).filter((x) => x.endsWith(".json")).map((x) => ({ name: x, rows: JSON.parse(readFileSync(`${OUT}/${x}`)) })), mean = (x) => x.reduce((a, b) => a + b, 0) / (x.length || 1);
function fitted(rows, soft) {
  const count = {}; for (const r of rows) for (const k in r.signs) count[k] = (count[k] ?? 0) + 1;
  const names = Object.keys(count).filter((k) => count[k] > 0.03 * rows.length).sort(), m = names.map((k) => mean(rows.map((r) => r.signs[k] ?? 0))), d = names.map((k, i) => Math.sqrt(mean(rows.map((r) => ((r.signs[k] ?? 0) - m[i]) ** 2))) || 1), base = mean(rows.map((r) => r.heard)), n = names.length;
  const x = rows.map((r) => names.map((k, i) => ((r.signs[k] ?? 0) - m[i]) / d[i])), a = names.map((_, i) => { const row = names.map((_, j) => { let s = i === j ? soft : 0; for (const v of x) s += v[i] * v[j]; return s; }); row.push(x.reduce((s, v, q) => s + v[i] * (rows[q].heard - base), 0)); return row; });
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) { const f = a[j][i] / a[i][i]; for (let k = i; k <= n; k++) a[j][k] -= f * a[i][k]; }
  return { base, mean: Object.fromEntries(names.map((k, i) => [k, m[i]])), worth: Object.fromEntries(names.map((k, i) => [k, a[i][n] / a[i][i] / d[i]])), much: Object.fromEntries(names.map((k, i) => [k, a[i][n] / a[i][i]])) };
}
const rank = (v) => { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), out = []; o.forEach(([, i], k) => { out[i] = k; }); return out; }, together = (a, b) => { const [p, q] = [rank(a), rank(b)], m = (p.length - 1) / 2; return p.reduce((s, x, i) => s + (x - m) * (q[i] - m), 0) / p.reduce((s, x) => s + (x - m) ** 2, 0); };
let [best, top] = [100, -1];
for (const soft of [10, 30, 100, 300, 1000]) { const all = songs.map(({ name, rows }) => { const k = fitted(songs.filter((s) => s.name !== name).flatMap((s) => s.rows), soft); return [name, together(rows.map((r) => expected(r.signs, k)), rows.map((r) => r.heard)), together(rows.map((r) => r.read), rows.map((r) => r.heard)), together(rows.map((r) => r.read ** 0.4 * expected(r.signs, k)), rows.map((r) => r.heard))]; }); const got = mean(all.map((x) => x[1])); console.log(`RIDGE ${soft}: of a song it was not told of, ${got.toFixed(3)} (by the rules alone ${mean(all.map((x) => x[2])).toFixed(3)}, by both ${mean(all.map((x) => x[3])).toFixed(3)}); ${all.map(([n, x]) => `${n.replace(".json", "")} ${x.toFixed(2)}`).join(", ")}`); if (got > top) { top = got; best = soft; } }
const knows = fitted(songs.flatMap((s) => s.rows), best), short = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +v.toPrecision(3)]));
console.log(`WORTH ${Object.entries(knows.much).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v.toFixed(3)}`).join("; ")}`);
console.log(`KNOWS export const KNOWS = ${JSON.stringify({ base: +knows.base.toFixed(3), mean: short(knows.mean), worth: short(knows.worth) })};`);
