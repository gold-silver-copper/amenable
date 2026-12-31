// node test/examples.js [FILE...]: what there is to listen to, into out/listen. For each track (those of
// tracks.js, or WAVs that are given) the track itself, three takes, and beside them what a remix must be better than:
// the same track at the same pace with an uncut break laid over it, through the same desk and master.
import { mkdirSync, writeFileSync } from "node:fs";
import { openAsBlob } from "node:fs";
import { basename } from "node:path";
import { readWav } from "../remix/file.js";
import { cleaned, listen } from "../remix/listen.js";
import { render, wavOf } from "../remix/render.js";
import { told } from "../remix/stems.js";
import { merged, struckIn, write } from "../remix/write.js";
import { head, measure } from "./measure.js";
import { alone, loop, song, weather, whole } from "./tracks.js";

/** The track from its hook on and a break, and nobody listens to the other. */
function overlaid(score, heard) {
  const { step, casts, loops: [loop], scenes, twice } = score, scene = { ...scenes.find((s) => s.name === "hook"), f: 0, n: Math.round(32 * 16 * step) }, frame = (x) => Math.round(x * step);
  const cuts = Array.from({ length: 16 }, (_, k) => ({ at: 32 * k, len: 32, cell: 0 }));
  return {
    ...score, frames: scene.n, scenes: [scene], sweeps: [], notes: [], lows: [],
    words: merged(Array.from({ length: 128 }, (_, b) => ({ at: 4 * b, len: 4, kind: "flow", from: casts.hook.beat + b / twice, gain: 1, tone: 0 })), twice, heard).map(({ at, len, ...w }) => ({ ...w, f: frame(at), n: frame(at + len) - frame(at), pace: 1 / (4 * step * twice), rate: 2 ** (score.semis / 12) })),
    cuts: cuts.map(({ at, len }) => ({ f: frame(at), n: frame(at + len) - frame(at), cell: 0, rate: 1, gain: 1, tape: 0 })),
    strokes: struckIn(loop, cuts).map((e) => ({ ...e, kit: "near", f: frame(e.at), n: Math.round(step) })).sort((a, b) => a.f - b.f),
  };
}

const given = process.argv.slice(2), tracks = given.length ? await Promise.all(given.map(async (f) => [basename(f).replace(/\.\w+$/, ""), await readWav(await openAsBlob(f))]))
  : [["song", song()], ["slow", song({ bpm: 82, bars: 16 })], ["drifts", song({ bpm: 98, to: 112 })], ["loop", loop()], ["alone", alone()], ["weather", weather()]];
const rows = [], db = (x) => (20 * Math.log10(Math.max(x, 1e-6))).toFixed(1).padStart(6);
for (const [name, track] of tracks) {
  const at = `out/listen/${name}`, clean = whole(cleaned(track)), t = performance.now(), kept = new Map(), heard = whole(told(clean, whole(listen(clean)), kept));
  mkdirSync(at, { recursive: true });
  const keep = (what, l, r) => { writeFileSync(`${at}/${what}.wav`, new Uint8Array(wavOf(l, r))); const m = measure(l, r); rows.push(`${`${name}/${what}`.padEnd(26)} ${m.bands.map((x) => x.toFixed(0).padStart(4)).join("")} | ${m.wide.map((x) => x.toFixed(0).padStart(4)).join("")} | ${[m.level, m.punch, m.moved, m.range].map((x) => x.toFixed(1).padStart(6)).join("")}`); };
  console.log(`\n${name}: ${heard.bpm.toFixed(2)} BPM (${heard.sure.toFixed(2)}), key ${heard.key.tonic} ${heard.key.mode}, ${heard.bars} bars, heard in ${((performance.now() - t) / 1000).toFixed(1)} s`);
  keep("0 the track", clean.l, clean.r);
  const plain = overlaid(write(heard, 1), heard), laid = whole(render(plain, heard, clean));
  keep("1 only laid over", laid.l, laid.r);
  for (const take of [1, 2, 3]) {
    const t = performance.now(), score = write(heard, take), { l, r, meters } = whole(render(score, heard, clean, { kept }));
    keep(`${take + 1} take ${take}`, l, r);
    console.log(`take ${take}: ${score.tempo} BPM, ${(l.length / 48000).toFixed(0)} s, ${score.words.length} words, ${score.cuts.length} cuts, made in ${((performance.now() - t) / 1000).toFixed(1)} s`);
    // (RMS of each bus in each scene, in dB: the track, the drums, the bass, the 808.)
    for (const m of meters) console.log(`  ${m.name.padEnd(6)} at ${(m.f / 48000).toFixed(0).padStart(3)} s  ${db(m.source)} ${db(m.drums)} ${db(m.bass)} ${db(m.low)}`);
  }
}
console.log(`\n${head}\n${rows.join("\n")}`);
