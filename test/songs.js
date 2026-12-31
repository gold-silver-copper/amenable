// node test/songs.js LANTERN GENRE NUMBER SEED...: remixes of a whole song, measured, and kept as WAVs in out/listen: what was heard of the song against what is known of it, and of each remix what an ear would notice.
import { mkdirSync, writeFileSync } from "node:fs";
import { made } from "../bakeoff.js";
import { clicksOf, cornersOf, listenTo } from "../breed/critic.js";
import { loudnessOf, wavOf } from "../play/render.js";
import { listen } from "../song/listen.js";
import { lantern } from "./lantern.js";
import { apart, followed, looks, named } from "./unknown.js";
import { head, measure } from "./measure.js";
import { waltz } from "./tracks.js";

const RATE = 48000, [folder, genre, number, ...seeds] = process.argv.slice(2), x = await lantern(folder, genre, number), { name, song, parts } = x, seconds = x.frames / RATE, begun = performance.now();
const told = listen(song, parts), alone = listen(song), took = (performance.now() - begun) / 2000, share = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
const lines = []; const print = (t) => { lines.push(t); console.log(t); };
for (const [how, h] of [["told", told], ["alone", alone]]) {
  const all = x.beats.filter((b) => b.at > 2 && b.at < seconds - 3), off = all.map((b) => 1000 * Math.min(...Array.from(h.beats, (t) => Math.abs(t / RATE - b.at)))).sort((a, b) => a - b), ones = all.filter((b) => b.one).filter((b) => { const k = h.beats.reduce((m, t, i) => (Math.abs(t / RATE - b.at) < Math.abs(h.beats[m] / RATE - b.at) ? i : m), 0); return (((k - h.first) % h.meter) + h.meter) % h.meter === 0; }).length / all.filter((b) => b.one).length;
  print(`BEAT ${name} ${how}: ${x.bpm} BPM in ${x.meter} is heard as ${h.bpm.toFixed(1)} (x${(h.bpm / x.bpm).toFixed(2)}) in ${h.meter}; off by ${share(off, 0.5).toFixed(0)} ms, 90% within ${share(off, 0.9).toFixed(0)}; ones right ${(100 * ones).toFixed(0)}%; sure ${h.sure.toFixed(2)}, drift ${h.drift.toFixed(3)}; key ${x.key} as ${h.key.name}; sings ${h.sings}; hooks ${h.hooks.map((i) => h.phrases[i].bar)}`);
}
print(`TIME ${name}: heard in ${took.toFixed(1)} s, a song of ${seconds.toFixed(0)} s`);
mkdirSync("out/listen", { recursive: true });
writeFileSync(`out/listen/${name}-0-song.wav`, new Uint8Array(wavOf(song.l, song.r)));
print(head); const row = (what, l, r) => { const m = measure(l, r); print(`MIX ${what.padEnd(24)} ${m.bands.map((v) => v.toFixed(0).padStart(4)).join("")} | ${m.wide.map((v) => v.toFixed(0).padStart(4)).join("")} | ${[m.level, m.punch, m.moved, m.range].map((v) => v.toFixed(1).padStart(6)).join("")}`); };
row(name, song.l, song.r);
const own = looks(song.l, song.r), w = waltz(138, 200), decoy = looks(w.l, w.r), past = [];
for (const seed of seeds.map(Number)) {
  const t = performance.now(), { l, r, notes, best, score, bench } = made(song, { parts, seed }), s = (performance.now() - t) / 1000;
  writeFileSync(`out/listen/${name}-${seed}.wav`, new Uint8Array(wavOf(l, r))); print(`\nREMIX ${name} ${seed}: ${s.toFixed(1)} s of work (${(s / seconds).toFixed(2)} of the song)\n${notes}`); row(`${name} ${seed}`, l, r);
  const at = (q) => Math.round(q * score.pace.step), spans = (kind) => score.scenes.filter((q) => q.kind === kind).map((q) => [at(q.at), Math.min(l.length, at(q.at + q.bars * score.n))]), drops = spans("drop"), calm = spans("breath");
  let top = 0, hole = 0, quiet = 0; for (let i = 0; i < l.length; i++) top = Math.max(top, Math.abs(l[i]), Math.abs(r[i])); for (let i = 0; i + 480 < l.length - RATE; i += 480) { let e = 0; for (let k = i; k < i + 480; k++) e += l[k] ** 2; if (e / 480 < 1e-6) quiet++; else { if (quiet > 70) hole++; quiet = 0; } }
  const h = followed(l, r, score.pace.tempo);
  print(`EAR ${name} ${seed}: drops ${loudnessOf(l, r, drops).toFixed(1)} LUFS, breaths ${calm.length ? loudnessOf(l, r, calm).toFixed(1) : "none"}; peak ${top.toFixed(3)}; clicks ${clicksOf(l).toFixed(2)} a second, the song itself ${clicksOf(song.l).toFixed(2)}; holes over 0.7 s ${hole}; its beat is found at ${h.bpm.toFixed(1)}, made at ${score.pace.tempo.toFixed(1)}, sure ${h.sure.toFixed(2)}; named ${named(l, r, score.semis, own, decoy).toFixed(2)}; unlike those before ${past.map((p) => apart(p, { l, r }).toFixed(2)).join(" ")}`);
  print(`DROPS ${name} ${seed}: ${score.drops.map((d) => { const from = Math.max(0, d - 2 * score.n), to = Math.min(score.long, from + 8 * score.n), a = at(from), b = Math.min(l.length, at(to)); if (to - from < 5 * score.n) return "short"; const j = listenTo({ l: l.subarray(a, b), r: r.subarray(a, b), meters: Object.fromEntries(["voice", "band", "drums", "low"].map((k) => [k, best.sounds?.[k] ?? new Float32Array(140).fill(0.1)])) }, score, [from, to], bench.cloth(score)); return `${j.quality.toFixed(2)}${j.said ? ` (${j.said})` : ""}`; }).join(", ")}; levels ${Object.entries(best.judged.seen).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(" ")}`);
  const near = {}; for (const c of cornersOf(l)) { const t = c / score.pace.step, by = [...score.cuts.flatMap((q) => [[q.at, `${q.who} ${q.done ?? "begins"}`], [q.at + q.len, `${q.who} ${q.done ?? ""} ends`]]), ...score.strokes.map((q) => [q.at, `${q.kit} ${q.hit}`]), ...score.basses.map((q) => [q.at, `bass ${q.sound}`])].filter(([a]) => Math.abs(a - t) * score.pace.step < 200).map(([, w]) => w); const k = [...new Set(by)].sort().join(" + ") || `within ${[...new Set(score.cuts.filter((q) => q.at < t && q.at + q.len > t && (q.crush || q.done)).map((q) => `${q.who} ${q.crush ? "crush" : q.done}`))].sort().join(" + ") || "nobody"}`; near[k] = (near[k] ?? 0) + 1; }
  print(`CORNERS ${name} ${seed}: ${Object.entries(near).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${v} ${k}`).join("; ")}`);
  past.push({ l, r });
}
writeFileSync(`out/listen/${name}.txt`, lines.join("\n"));
