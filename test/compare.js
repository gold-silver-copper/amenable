// node test/compare.js LANTERN NUMBER for each of the songs, and then node test/compare.js LANTERN: is the search worth anything? The same work done two ways, in everything alike but one: a pool of so many readings, corners chosen from it, and so many renderings for each corner. By the search,
// the pool comes of the archive and the renderings go to children too; by chance, each of the pool is grown anew from the same words, and only they are rendered. Both have the critic. A third is grown blind, and nobody judges it.
// What each gives is judged by the critic, and by measures he does not know (test/unknown.js). Of those the first, `named`, is the one that was chosen to count before this was run; the others are told, whatever they say.
// (The songs are such as were used for nothing before: the comparison was lost twice on others, and the critic changed after that.)
import { Archive, Bench, CORNERS, contest, one, search, verdict, worth } from "../breed/search.js";
import { LANG, PRIOR } from "../breed/words.js";
import { listen } from "../song/listen.js";
import { random } from "../sound/random.js";
import { lantern } from "./lantern.js";
import { apart, followed, looks, named, told } from "./unknown.js";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

const [folder, which] = process.argv.slice(2), RUNS = 2, SPOTS = 8, OUT = "out/compare", mean = (x) => x.reduce((a, b) => a + b, 0) / (x.length || 1), f = (x) => x.toFixed(3);
const SONGS = [["trap", 4], ["black-metal", 5], ["dubstep", 3], ["witch-house", 3]];
mkdirSync(OUT, { recursive: true });
const pairs = [], wins = {}, sums = {};
/** Whether one way was better than the other in one pair, by one measure. */
const pair = (what, a, b) => { pairs.push([what, a, b]); const w = (wins[what] ??= [0, 0, 0]); w[a > b + 1e-9 ? 0 : b > a + 1e-9 ? 1 : 2]++; const s = (sums[what] ??= []); s.push(a - b); };
/** One song (its number in SONGS), held against the next: whose notes are other notes. */
async function compared(k) {
  const x = await lantern(folder, ...SONGS[k]), y = await lantern(folder, ...SONGS[(k + 1) % SONGS.length]), { name, song: s, parts } = x, whole = ({ song }) => looks(song.l.subarray(0, 100 * 48000), song.r.subarray(0, 100 * 48000)), own = whole(x), other = whole(y);
  const bench = new Bench(s, parts, listen(s, parts)), { budget, renders } = worth(bench.heard.frames / 48000), sounds = { search: [], chance: [], blind: [] }, eye = [], ear = [];
  const judged = (x) => { const t = bench.tried(x.tree), { semis } = t.score, h = followed(t.l, t.r, t.score.pace.tempo); return { sound: t, critic: verdict({ ...x, judged: t.judged }), ear: t.judged.quality, named: named(t.l, t.r, semis, own, other), right: h.right, sure: h.sure, told: told(t.l, t.r) }; };
  const drawn = (archive, corners, spot, seed, children) => { const c = corners[spot]; let best = null; for (const { best: b } of contest(bench, archive, c, corners.filter((x) => x !== c), { budget: renders, seed, children })) best = b; return best; };
  for (let run = 1; run <= RUNS; run++) {
    const archive = search(bench.heard, { seed: run, budget }), rand = random(`chance ${name} ${run}`), pool = new Archive(), all = []; for (let i = 0; i < budget; i++) { const x = one(LANG.grow("Remix", rand, PRIOR), bench.heard); pool.add(x); all.push(x); }
    const mine = archive.corners(CORNERS), theirs = pool.corners(CORNERS); pair("worth of the archive", archive.worth, pool.worth); pair("kinds in the archive", archive.cells.size, pool.cells.size); pair("how good a kind is, where both know it", ...[archive, pool].map((x, i, both) => mean([...x.cells].filter(([k]) => both[1 - i].cells.has(k)).map(([, c]) => c.quality))));
    console.log(`${name} run ${run}: archive ${archive.cells.size} kinds worth ${f(archive.worth)}, chance ${pool.cells.size} worth ${f(pool.worth)}; ${budget} read, ${renders} rendered for each`);
  for (let spot = 0; spot < SPOTS; spot++) {
    const seed = 100 * run + spot, a = judged(drawn(archive, mine, spot, seed, true)), b = judged(drawn(pool, theirs, spot, seed, false)), c = judged(all[spot]);
    sounds.search.push(a.sound); sounds.chance.push(b.sound); sounds.blind.push(c.sound); eye.push(all[spot].quality); ear.push(c.sound.judged.quality);
    for (const m of ["critic", "ear", "named", "right", "sure", "told"]) { pair(`${m}, against chance and the critic`, a[m], b[m]); pair(`${m}, against chance alone`, a[m], c[m]); }
    console.log(`${name.padEnd(16)} ${seed}  critic ${f(a.critic)} ${f(b.critic)} ${f(c.critic)}  named ${f(a.named)} ${f(b.named)} ${f(c.named)}  sure ${f(a.sure)} ${f(b.sure)} ${f(c.sure)}  told ${f(a.told)} ${f(b.told)} ${f(c.told)}`);
    for (const x of Object.values(sounds)) for (const t of x) t.cloth = null;
  } }
  const between = (x) => { const d = []; for (let i = 0; i < x.length; i++) for (let j = i + 1; j < x.length; j++) d.push(apart(x[i], x[j])); return mean(d); }; pair("how unlike they are, against chance and the critic", between(sounds.search), between(sounds.chance)); pair("how unlike they are, against chance alone", between(sounds.search), between(sounds.blind));
  const rank = (v) => { const o = [...v].sort((a, b) => a - b); return v.map((a) => o.indexOf(a)); }, [p, q] = [rank(eye), rank(ear)], m = (eye.length - 1) / 2; console.log(`${name}: what is read and what is heard go together by ${f(p.reduce((t, a, i) => t + (a - m) * (q[i] - m), 0) / p.reduce((t, a) => t + (a - m) ** 2, 0))} (${eye.length} grown blind)`);
  writeFileSync(`${OUT}/${name}.json`, JSON.stringify(pairs));
}
if (which !== undefined) { await compared(Number(which)); process.exit(0); }
for (const file of readdirSync(OUT)) for (const [what, a, b] of JSON.parse(readFileSync(`${OUT}/${file}`))) pair(what, a, b);
/** How likely so many wins of so many are, or more, where a coin decides. */
const coin = (w, n) => { let p = 0; for (let k = w; k <= n; k++) { let c = 1; for (let i = 0; i < k; i++) c = (c * (n - i)) / (i + 1); p += c / 2 ** n; } return p; };
console.log(`\nThe same work: ${RUNS} runs of ${SPOTS} remixes of ${SONGS.length} songs. Search against the other: won, lost, even; the mean difference; how likely by a coin.`);
for (const [what, [w, l, e]] of Object.entries(wins)) console.log(`${what.padEnd(58)} ${String(w).padStart(3)} ${String(l).padStart(3)} ${String(e).padStart(3)}   ${mean(sums[what]) >= 0 ? "+" : ""}${f(mean(sums[what]))}   p ${coin(w, w + l).toFixed(4)}`);
// (What has to hold: it is better than what is grown blind, by the critic and by what he does not know, and its archive is better than one filled by chance. Against chance that has the critic too, what is told above is told.)
const holds = (what) => wins[what][0] > wins[what][1];
if (!["critic, against chance alone", "named, against chance alone", "worth of the archive"].every(holds)) { console.log("The search does not do what README.md says of it."); process.exit(1); }
