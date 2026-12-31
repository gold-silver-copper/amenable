// A song as the rest wants it: no longer than eight minutes, no shorter than can be cut, two sides, and nothing in it that is no number.
import { LONGEST, RATE } from "./file.js";

/** The fewest seconds there are. What is shorter goes round. */
const LEAST = 12;
export function fitted(song, parts = null) {
  const most = LONGEST * RATE, n = Math.min(most, song.l.length), long = Math.max(n, LEAST * RATE);
  const side = (x) => {
    let bad = x.length === 0; for (let i = 0; i < n && !bad; i++) bad = !Number.isFinite(x[i]);
    if (!bad && long === n) return x.length === n ? x : x.subarray(0, n);
    const y = new Float32Array(long); for (let i = 0; i < long && n; i++) { const v = x[i % n]; y[i] = Number.isFinite(v) ? v : 0; } return y;
  };
  const both = (x) => ({ l: side(x.l), r: side(x.r ?? x.l) });
  return { song: both(song), parts: parts?.voice && parts?.drums ? { voice: both(parts.voice), drums: both(parts.drums) } : null };
}
