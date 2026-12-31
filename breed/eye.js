// What a score tells of how it will sound. The critic's rules for a score (critic.js) are what a musician would ask; these are what was found by rendering many that were grown blind, from songs that are used for nothing else, and
// listening to them (test/calibrate.js). A sum of signs, each times what it is worth; so the thousands that are only read are read with an ear for those eight bars that will be heard.

import { tryOf } from "./score.js";
import { KNOWS } from "./eye-knows.js";

const db = (x) => 10 ** (x / 20), log = (x) => Math.log10(x + 0.02);
/** The signs of the part of a score that is tried, by name. */
export function signs(score, heard) {
  const [from, to] = tryOf(score), { n, scenes, pace } = score, s = {}, add = (k, v = 1) => { s[k] = (s[k] ?? 0) + v; }, drop = score.drop, long = Math.max(1, to - drop), before = Math.max(1, drop - from), per = heard.level.length;
  const eighth = (src) => ((Math.floor(src / (2 * pace.beats)) % per) + per) % per, sceneAt = (at) => scenes.findLast((x) => x.at <= at + 1e-6) ?? scenes[0];
  let [voice, band, calm, held, whole, starts] = [0, 0, 0, 0, 0, 0]; const ones = new Set();
  for (const c of score.cuts) {
    if (c.at + c.len <= from || c.at >= to) continue;
    const a = Math.max(from, c.at), b = Math.min(to, c.at + c.len), in_ = a >= drop - 1e-6, m = sceneAt(a).mix, song = c.who === "voice" || c.who === "band";
    if (song) for (let x = a; x < b; x += 2) { const e = eighth(c.src + x - c.at), w = Math.min(2, b - x), v = c.who === "voice" ? heard.voiced[e] * db(m.voice) : heard.level[e] * db(m.band); if (x >= drop - 1e-6) { if (c.who === "voice") voice += (w * v * v) / long; else band += (w * v * v) / long; } else calm += (w * v * v) / before; }
    if (!in_) { if (!song) calm += ((b - a) / before) * 0.5 * db(2 * m.tape); continue; }
    const part = (b - a) / long;
    if (song) { if (c.done !== "stop" && !c.rev && !c.semis && !c.rate && b - a >= 2) held += part; if (b - a >= 8) whole += part; } else { starts += 1 / long; ones.add(Math.round((a % n) * 10) / 10); }
    add(`${song ? c.who : "tape"} ${c.crush ? "crush" : c.done ?? "plain"}`, part); if (c.thin) add("thin", part);
    if (!song) add(`kit ${score.tapes[c.who].kit}`, part);
  }
  for (const e of score.strokes) if (e.at >= drop && e.at < to) add(`${e.kit} ${e.hit}`, 8 / long); else if (e.at >= from && e.at < drop) calm += (0.15 * (e.hit === "hat" || e.hit === "rim" ? 0.1 : 1)) / before;
  let bass = 0; for (const b of score.basses) if (b.at >= drop && b.at < to) { add(`bass ${b.sound}`, b.len / long); bass += b.len / long; } else if (b.at >= from && b.at < drop) calm += (0.1 * b.len) / before;
  const last = sceneAt(drop - 1); add(`from ${last.kind} ${last.kind === "rise" ? "" : last.name}`); for (const w of [last.name].flat(3)) if (last.kind === "rise") add(`wound ${w}`);
  let known = 0; for (const p of ["one", "two"]) known += score.tapes[p].strokes.length / 64;
  Object.assign(s, { voice: log(voice), band: log(band), song: log(voice + band), calm: log(calm), rises: log(voice + band + 0.5) - log(calm), held, whole, starts, bass, nobody: +(bass < 0.02), hush: last.hush ?? 0, strokes: known });
  // (Pace and pitch are no signs: the critic likes what is slow and high, for that is easier to hear a song in, and all remixes would be slow and high.)
  s[`weight ${score.weight}`] = 1; s[`wear ${score.wear}`] = 1;
  return s;
}
/** How well one is likely to be judged once it is listened to, 0 to 1, by its signs. */
export function expected(s, knows = KNOWS) {
  if (!knows) return 1;
  let y = knows.base; for (const k in knows.worth) y += knows.worth[k] * ((s[k] ?? 0) - knows.mean[k]);
  return Math.max(0.02, Math.min(1, y));
}
