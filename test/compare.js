// node test/compare.js LANTERN: is the search worth anything? The same work done two ways: so many scores read and so many rendered, by the search, or by growing that many remixes from the same words by chance, reading them all
// and having the best rendered. (So chance has the critic too; without one it is asked for by itself.) What each gives is judged by the critic, and by measures he does not know (test/unknown.js).
import { Archive, Bench, CORNERS, one, unassisted, verdict, worth } from "../breed/search.js";
import { LANG, PRIOR } from "../breed/words.js";
import { listen } from "../song/listen.js";
import { random } from "../sound/random.js";
import { lantern } from "./lantern.js";
import { apart, followed, looks, named, told } from "./unknown.js";
import { song, waltz } from "./tracks.js";

const [folder] = process.argv.slice(2), SEEDS = 6, mean = (x) => x.reduce((a, b) => a + b, 0) / (x.length || 1), f = (x) => x.toFixed(3);
const songs = [{ name: "made up", song: song({ bpm: 118, bars: 48 }), parts: null }, { name: "made up waltz", song: waltz(138, 80), parts: null }];
for (const [genre, number] of [["trap", 2], ["black-metal", 3]]) songs.push(await lantern(folder, genre, number));
const wins = {}, sums = {}, rows = [];
/** Whether one way was better than the other in one pair, by one measure. */
const pair = (what, a, b) => { const w = (wins[what] ??= [0, 0, 0]); w[a > b + 1e-9 ? 0 : b > a + 1e-9 ? 1 : 2]++; const s = (sums[what] ??= []); s.push(a - b); };
const seen = songs.map(({ song }) => looks(song.l.subarray(0, 100 * 48000), song.r.subarray(0, 100 * 48000)));
for (const [k, { name, song: s, parts }] of songs.entries()) {
  const bench = new Bench(s, parts, listen(s, parts)), { budget, renders } = worth(bench.heard.frames / 48000), other = seen[(k + 1) % songs.length], sounds = { search: [], chance: [], blind: [] };
  const judged = (x) => { const t = bench.tried(x.tree), { semis } = t.score, h = followed(t.l, t.r, t.score.pace.tempo); return { sound: t, critic: verdict({ ...x, judged: t.judged }), named: named(t.l, t.r, semis, seen[k], other), right: h.right, sure: h.sure, told: told(t.l, t.r) }; };
  for (let seed = 1; seed <= SEEDS; seed++) {
    let found; for (const work = unassisted(bench, seed); ;) { const { done, value } = work.next(); if (done) { found = value; break; } }
    const rand = random(`chance ${name} ${seed}`), archive = new Archive(), all = []; for (let i = 0; i < budget; i++) { const x = one(LANG.grow("Remix", rand, PRIOR), bench.heard); archive.add(x); all.push(x); }
    const blind = all[0], top = [...all].sort((a, b) => b.quality - a.quality).slice(0, renders); for (const x of top) x.judged = bench.tried(x.tree).judged;
    const a = judged(found.best), b = judged(top.reduce((x, y) => (verdict(y) > verdict(x) ? y : x))), c = judged(blind);
    sounds.search.push(a.sound); sounds.chance.push(b.sound); sounds.blind.push(c.sound);
    for (const m of ["critic", "named", "right", "sure", "told"]) { pair(`${m}, against chance and the critic`, a[m], b[m]); pair(`${m}, against chance alone`, a[m], c[m]); }
    if (seed === 1) { pair("worth of the archive", found.archive.worth, archive.worth); pair("kinds in the archive", found.archive.cells.size, archive.cells.size); }
    rows.push(`${name.padEnd(16)} ${seed}  critic ${f(a.critic)} ${f(b.critic)} ${f(c.critic)}  named ${f(a.named)} ${f(b.named)} ${f(c.named)}  sure ${f(a.sure)} ${f(b.sure)} ${f(c.sure)}  told ${f(a.told)} ${f(b.told)} ${f(c.told)}  archive ${found.archive.cells.size} ${f(found.archive.worth)} against ${archive.cells.size} ${f(archive.worth)}`); console.log(rows.at(-1));
    for (const x of Object.values(sounds)) for (const t of x) t.cloth = null;
  }
  const between = (x) => { const d = []; for (let i = 0; i < x.length; i++) for (let j = i + 1; j < x.length; j++) d.push(apart(x[i], x[j])); return mean(d); }; pair("how unlike the six are, against chance and the critic", between(sounds.search), between(sounds.chance)); pair("how unlike the six are, against chance alone", between(sounds.search), between(sounds.blind));
}
/** How likely so many wins of so many are, or more, where a coin decides. */
const coin = (w, n) => { let p = 0; for (let k = w; k <= n; k++) { let c = 1; for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1); p += c / 2 ** n; } return p; };
console.log(`\nThe same work: ${CORNERS} corners a run, ${SEEDS} remixes of ${songs.length} songs. Search against the other: won, lost, even; the mean difference; how likely by a coin.`);
for (const [what, [w, l, e]] of Object.entries(wins)) console.log(`${what.padEnd(58)} ${String(w).padStart(3)} ${String(l).padStart(3)} ${String(e).padStart(3)}   ${mean(sums[what]) >= 0 ? "+" : ""}${f(mean(sums[what]))}   p ${coin(w, w + l).toFixed(4)}`);
if (wins["critic, against chance and the critic"][0] <= wins["critic, against chance and the critic"][1]) { console.log("The search is no better than chance."); process.exit(1); }
