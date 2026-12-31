// A map of the atoms on which those lie together that are alike: each holds on to its nearest and pushes away whom it meets, until it is still
// (after Tang and others 2016). The same song always makes the same map.

import { BANDS } from "./frames.js";
import { random } from "../players/random.js";

/** `{ x, y }`, a place from 0 to 1 for each atom. A generator. */
export function* mapped(atoms) {
  const { length } = atoms, x = new Float32Array(length).fill(0.5), y = new Float32Array(length).fill(0.5), wide = BANDS + 7, NEAR = 8, points = new Float32Array(length * wide), die = random("map");
  if (length < 3) return { x, y };
  atoms.forEach((a, i) => {
    const o = i * wide;
    for (let b = 0; b < BANDS; b++) points[o + b] = a.bands[b] / 14;
    points[o + BANDS] = (a.midi ?? 45) / 9; points[o + BANDS + 1] = a.midi === null ? 0 : 1.6; points[o + BANDS + 2] = 1.5 * a.struck; points[o + BANDS + 3] = Math.log2(a.n / 4800) * 0.5; points[o + BANDS + 4] = a.loud / 16;
    points[o + BANDS + 5] = a.part === "voice" ? 2.4 : 0; points[o + BANDS + 6] = a.part === "drums" ? 2.4 : 0;
  });
  // Whom each is likest.
  const near = new Int32Array(length * NEAR).fill(-1), far = new Float32Array(NEAR);
  for (let i = 0; i < length; i++) {
    far.fill(Infinity);
    for (let j = 0; j < length; j++) {
      if (j === i) continue;
      let d = 0;
      const worst = far[NEAR - 1];
      for (let k = 0; k < wide && d < worst; k++) { const e = points[i * wide + k] - points[j * wide + k]; d += e * e; }
      if (d >= worst) continue;
      let k = NEAR - 1;
      for (; k && far[k - 1] > d; k--) { far[k] = far[k - 1]; near[i * NEAR + k] = near[i * NEAR + k - 1]; }
      far[k] = d; near[i * NEAR + k] = j;
    }
    if (!(i & 63)) yield (0.7 * i) / length;
  }
  // They set out by how high and how bright they are.
  const px = new Float64Array(length), py = new Float64Array(length);
  atoms.forEach((a, i) => { px[i] = 3 * (a.bright - 4) + (a.part === "voice" ? -9 : a.part === "drums" ? 9 : 0) + die(); py[i] = 0.35 * ((a.midi ?? 50) - 60) + 5 * (a.struck - 0.5) + (a.part === "bed" ? 9 : 0) + die(); });
  const ROUNDS = 160;
  for (let round = 0; round < ROUNDS; round++) {
    const step = 0.9 * (1 - round / ROUNDS);
    for (let i = 0; i < length; i++) {
      for (let k = 0; k < NEAR; k++) {
        const j = near[i * NEAR + k];
        if (j < 0) continue;
        const dx = px[j] - px[i], dy = py[j] - py[i], g = (step * 0.35 * (dx * dx + dy * dy)) / (1 + dx * dx + dy * dy) / (0.6 + Math.hypot(dx, dy));
        px[i] += g * dx; py[i] += g * dy; px[j] -= g * dx; py[j] -= g * dy;
      }
      for (let k = 0; k < 4; k++) {
        const j = Math.floor(die() * length), dx = px[i] - px[j], dy = py[i] - py[j], d = 1 + dx * dx + dy * dy, g = (step * 3) / (d * (0.3 + dx * dx + dy * dy) ** 0.5);
        px[i] += g * dx; py[i] += g * dy;
      }
    }
    if (!(round & 3)) yield 0.7 + (0.3 * round) / ROUNDS;
  }
  // Into the frame, a few that ran far away pulled back to its edge.
  for (const [p, out] of [[px, x], [py, y]]) { const s = Float64Array.from(p).sort(), a = s[Math.floor(0.004 * length)], b = s[Math.ceil(0.996 * (length - 1))]; for (let i = 0; i < length; i++) out[i] = Math.min(1, Math.max(0, (p[i] - a) / (b - a || 1))); }
  return { x, y };
}
