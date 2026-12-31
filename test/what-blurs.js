// node test/what-blurs.js: how much the sound moves from moment to moment (measure.js), scene by scene, as FEEL is changed. (It favours
// whoever has no bass, for it counts low bands like any others: so compare like with like, and then listen.)
import { cleaned, listen } from "../remix/listen.js";
import { FEEL, render } from "../remix/render.js";
import { write } from "../remix/write.js";
import { measure } from "./measure.js";
import { alone, song, whole } from "./tracks.js";
const TRIES = { "as it was": { falls: 0.2, within: 0.125, beats: 0, ring: 1.6 }, "bass falls": { falls: 0.7, within: 0.11, beats: 0, ring: 1.6 }, "bass falls more": { falls: 0.9, within: 0.07, beats: 0, ring: 0.7 }, "band sinks": { falls: 0.2, within: 0.125, beats: 0.65, ring: 1.6 }, "band sinks more": { falls: 0.2, within: 0.125, beats: 0.9, ring: 1.6 }, "both": { falls: 0.7, within: 0.11, beats: 0.65, ring: 1 }, "both, more": { falls: 0.9, within: 0.07, beats: 0.9, ring: 0.7 } };
const sums = {};
for (const track of [song(), song({ bpm: 98, to: 112 }), alone()]) {
  const clean = whole(cleaned(track)), heard = whole(listen(clean));
  for (const take of [1, 2]) for (const [name, { only, ...what }] of Object.entries(TRIES)) {
    Object.assign(FEEL, what);
    const score = write(heard, take), { l, r } = whole(render(score, heard, clean, only ? { only } : {}));
    for (const s of [{ name: "whole", f: 0, n: l.length }, ...score.scenes]) { const m = measure(l.subarray(s.f, s.f + s.n), r.subarray(s.f, s.f + s.n)); ((sums[name] ??= {})[s.name] ??= []).push([m.moved, m.punch]); }
  }
}
const scenes = ["whole", "hook", "other", "all", "cut", "knife", "trap", "witch"], mean = (all, k) => all.reduce((s, x) => s + x[k], 0) / all.length;
console.log("moved / punch".padEnd(36), scenes.map((s) => s.padStart(11)).join(""));
for (const [name, by] of Object.entries(sums)) console.log(name.padEnd(36), scenes.map((s) => (by[s] ? `${mean(by[s], 0).toFixed(2)}/${mean(by[s], 1).toFixed(1)}` : "-").padStart(11)).join(""));
