// One stroke on one of Muzyka's modelled drums, in its room, as a recording: what a song has no drum for is played by these,
// and what it has is laid upon them.
import { Room, chosen, clamp, keep, soft } from "./dsp.js";
import { KITS } from "./drums-kits.js";
import { pair, trimmed } from "./drums-ring.js";

/** How loud a stroke is: its loudest 40 ms, its lows for less, as they are to an ear. */
export function weight(l, r, rate) {
  const n = Math.round(0.02 * rate), a = 1 - keep(0.0012, rate);
  let [low, e, past, best] = [0, 0, 0, 0];
  for (let i = 0; i < l.length && i < rate; i++) {
    const x = (l[i] + r[i]) / 2;
    low += (x - low) * a;
    e += (x - 0.55 * low) ** 2 + 0.25 * (l[i] - r[i]) ** 2;
    if (i % n === n - 1) { best = Math.max(best, e + past); past = e; e = 0; }
  }
  return Math.sqrt(Math.max(best, e + past) / (2 * n));
}

/** Strokes that were made before, the longest unheard first. */
const kept = new Map(), MOST = 160;

/** Whether a kit has such a drum. */
export const has = (kit, hit) => !!KITS[kit]?.hits[hit]?.make;

/** `[l, r]`: a stroke as hard as `vel` (0 to 1), the `take`th of its kind, as loud as every other of its drum. */
export function struck(kit, hit, vel, take, rate) {
  const key = `${kit}/${hit}/${vel}/${take}/${rate}`, old = kept.get(key);
  if (old) { kept.delete(key); kept.set(key, old); return old; }
  const { hits, room } = chosen(KITS, kit, "kit"), { make, d, gain, down = 66 } = chosen(hits, hit, "drum");
  const s = trimmed(make(rate, d, vel, 1 + take * 13 + Math.round(vel * 50) * 101, 48), rate, down), l = s[0], r = s.at(-1);
  let top = 1e-9;
  for (const x of s) for (let i = 0; i < x.length; i++) top = Math.max(top, Math.abs(x[i]));
  const w = (gain / (weight(l, r, rate) || 1)), over = clamp((w * top) / 0.95, 1, 1.9), k = Math.min(w, (0.95 * over) / top) / 0.95;
  const rings = Math.round(Math.min(0.7, room.seconds * 0.8) * rate), n = l.length + rings, out = pair(n), sent = pair(n), wet = pair(n);
  for (let i = 0; i < l.length; i++) {
    const a = Math.min(1, i / 12), u = l[i] * k * a, v = r[i] * k * a;
    out[0][i] = 0.95 * (over > 1 ? soft(u) : u); out[1][i] = 0.95 * (over > 1 ? soft(v) : v);
    sent[0][i] = out[0][i] * (d.send ?? 0.2); sent[1][i] = out[1][i] * (d.send ?? 0.2);
  }
  // A gate shuts the room as it blooms, where the kit has one.
  new Room(rate, room.seconds, room.dark, room.size).run(...sent, ...wet, 0, n);
  const shuts = room.gate ? Math.round(room.gate * rate) : l.length, fall = keep(room.gate ? 0.02 : 0.12, rate);
  for (let i = 0, g = room.much * 0.8; i < n; i++) { if (i > shuts) g *= fall; const end = Math.min(1, (n - i) / 480); out[0][i] = (out[0][i] + wet[0][i] * g) * end; out[1][i] = (out[1][i] + wet[1][i] * g) * end; }
  kept.set(key, out);
  if (kept.size > MOST) kept.delete(kept.keys().next().value);
  return out;
}
