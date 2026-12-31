// node test/bench.js: what the drums cost before they are played, kit by kit, and what the stage costs while it plays.
import { KITS } from "../players/drums-kits.js";
import { pressed, stroke } from "../stage/drums.js";

for (const kit of ["break", "studio", "metal", "room", "cellar", "wood", "blast", "hall", "press", "heavy", "tight", "machine", "wide", "dusty", "gabber"]) {
  const each = Object.keys(KITS[kit].hits).map((hit) => { const t = performance.now(); for (const v of [0.4, 0.7, 1]) stroke(kit, hit, v, 0); return [hit, performance.now() - t]; }), t = performance.now();
  pressed({ kit, bpm: 150, steps: 32, hits: [[0, "kick", 1], [4, "snare", 1], [6, "hat", 0.5]], worn: 0.4, seed: 1 });
  console.log(`KIT ${kit.padEnd(8)} ${each.reduce((s, [, ms]) => s + ms, 0).toFixed(0).padStart(5)} ms for three strokes of each: ${each.map(([h, ms]) => `${h} ${ms.toFixed(0)}`).join(" ")}; a break ${(performance.now() - t).toFixed(0)}`);
}
