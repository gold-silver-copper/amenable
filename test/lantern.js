// Songs of Lantern's, which are worked out from a score: so of each it is known when every beat falls, where its bars begin and what key it is in. LANTERN is where that repository
// lies (.github/workflows/ci.yml fetches it); nothing of it is kept here.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export async function lantern(folder, genre, number) {
  const from = (file) => import(pathToFileURL(resolve(folder, file))), { default: songs } = await from(`songs/${genre}.js`), { perform, readKey, write } = await from("music/song.js"), { Renderer } = await from("engine/render.js");
  const made = write(songs, `${genre}/${number}`), score = perform(made), sung = score.players.findIndex((p) => /^(tune|lead|voice|sings|air|melody|talk|top|first)$/.test(p)), drums = score.players.map((_, p) => p).filter((p) => made.players[score.players[p]].drums);
  /** What it sounds like, whole or of some players alone. */
  const played = (only = null) => {
    const s = only ? { ...score, events: score.events.filter((e) => only.includes(e.p)) } : score, r = new Renderer(s, made), l = new Float32Array(score.frames), x = new Float32Array(score.frames);
    for (let f = 0; f < l.length; f += 48000) r.fill(l.subarray(f, Math.min(l.length, f + 48000)), x.subarray(f, Math.min(l.length, f + 48000)));
    return { l, r: x };
  };
  const beats = [], ones = [];
  for (let b = 0; b < score.bars; b++) for (let k = 0; k < score.meter; k++) { const f = score.at[b] + ((score.at[b + 1] - score.at[b]) * k) / score.meter; beats.push(f); if (!k) ones.push(f); }
  const silent = () => ({ l: new Float32Array(score.frames), r: new Float32Array(score.frames) });
  // (Who leads it is as good as a singer, for whoever wants to know what is done with one.)
  return { name: `${genre}-${number}`, ...played(), beats, ones, meter: score.meter, bpm: score.bpm, key: readKey(made.key), said: made.key, parts: () => ({ voice: sung < 0 ? silent() : played([sung]), drums: drums.length ? played(drums) : silent() }) };
}
/** How far the beats that were found are from those that are there: `{ off, wide, ratio, ones }`, in ms: the middle one and that within which nine of ten are; how many times as fast it was taken for; how many bars begin where they do. */
export function compared(known, { beats, ones, bpm }) {
  const near = (all, x) => { let [a, z] = [0, all.length - 1]; while (z - a > 1) { const m = (a + z) >> 1; if (all[m] <= x) a = m; else z = m; } return Math.abs(all[a] - x) < Math.abs(all[z] - x) ? a : z; }, own = known.beats, signed = [...own].filter((b) => b > beats[0] - 2000 && b < beats.at(-1) + 2000).map((b) => (b - beats[near(beats, b)]) / 48).sort((a, b) => a - b), errors = signed.map(Math.abs).sort((a, b) => a - b);
  const right = ones.filter((b) => b < known.frames && Math.abs(own[near(own, b)] - b) < 3000 && (((near(own, b) - known.first) % known.meter) + known.meter) % known.meter === 0).length;
  return { late: signed[signed.length >> 1], off: errors[errors.length >> 1], wide: errors[Math.floor(errors.length * 0.9)], ratio: known.bpm / bpm, ones: right / ones.length };
}
