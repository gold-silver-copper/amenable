// Phrases by search. A rhythm asks for pieces, each at a pitch, of a length, sung or struck; of all atoms the row is taken that answers best and whose
// joins are heard least: near in pitch and loudness, alike where one ends and the next begins, or neighbours in the song already, so that words stay words
// (concatenative synthesis with a target: Hunt and Black 1996, Schwarz 2000).

import { clamp } from "../players/dsp.js";
import { RATE } from "../net/file.js";
import { BANDS } from "../listen/frames.js";
import { inKey } from "../listen/key.js";

/** Atoms asked of for each place in a row. */
const KEEP = 40;

/** Rhythms of a bar in sixteenths: how long each piece is, 0 before one that is a rest. */
const CELLS = { calm: [[4, 4], [6, 2], [8], [-2, 6], [3, 5]], walking: [[2, 2, 4], [3, 3, 2], [4, 2, 2], [-2, 2, 4], [2, 4, 2], [3, 1, 4]], quick: [[2, 2, 2, 2], [1, 1, 2, 4], [3, 3, 1, 1], [2, 1, 1, 2, 2], [1, 2, 1, 2, 2], [-1, 1, 2, 2, 2], [1, 1, 1, 1, 4]] };
/** A row of places for `steps` sixteenths: `[{ at, long }]`. It says one thing, says it again, and then turns it: a question has a shape. */
export function rhythm(rand, steps, how) {
  const one = rand.pick(CELLS[how]), two = rand.pick(CELLS[how]), row = steps <= 8 ? [one] : steps <= 12 ? [one, two] : steps <= 16 ? rand.pick([[one, two], [one, one]]) : rand.pick([[one, two, one, rand.pick(CELLS[how])], [one, one, two, rand.pick(CELLS.walking)], [one, two, two, one]]), out = [];
  let at = 0;
  for (let k = 0; at < steps; k++) for (const x of row[k % row.length]) { const long = Math.min(Math.abs(x), steps - at); if (long <= 0) break; if (x > 0) out.push({ at, long }); at += long; }
  return out;
}

/** The atoms a phrase can be made of: what is sung, or where nobody sings what is plucked; and struck, for whoever wants noise. */
export function voices(heard, { ban }, only = null) {
  const kinds = only ?? (heard.sung ? ["syllable", "vowel"] : ["note", "chord"]), found = heard.atoms.filter((a) => kinds.includes(a.kind) && !ban.has(a.id) && a.n > 0.045 * RATE);
  return found.length > 5 || only ? found : heard.atoms.filter((a) => a.kind !== "breath" && !ban.has(a.id));
}

/**
 * The best row of atoms for these places: `places` are `{ long (seconds), midi, struck, loud }`, each wish may be missing. `used` counts how often each atom was
 * played already, `chordAt(k)` is the chord under the kth. Gives `[{ a, tune }]`, `tune` semitones it is moved. `luck` is how far chance may lead from the best.
 */
export function found(pool, places, { keys, used, favour, rand, chordAt, luck = 0.7 }) {
  if (!pool.length || !places.length) return [];
  const usual = pool.map((a) => a.loud).sort((a, b) => a - b)[pool.length >> 1], rows = places.map((p, k) => {
    const die = rand.fork(`place${k}`);
    return pool.map((a) => {
      let [cost, tune] = [luck * die(), 0];
      if (a.midi !== null) {
        // It is moved as little as it can be to a note that fits the chord, or else the key.
        const want = p.midi ?? a.midi, near = a.midi + 12 * Math.round((want - a.midi) / 12), to = p.midi !== undefined && Math.abs(want - near) <= 4 ? want : inKey(a.midi, keys, chordAt?.(k) ?? null), octave = 12 * Math.round((a.midi - to) / 12);
        tune = to + octave - a.midi; cost += 0.16 * Math.abs(tune) + 0.05 * Math.abs(a.midi + tune - want) + (p.midi !== undefined && Math.abs(want - near) > 4 ? 0.4 : 0);
      } else cost += p.midi !== undefined ? 0.5 : 0.1;
      const long = a.n / RATE;
      if (long < p.long) cost += 1.2 * (1 - long / p.long); else cost += 0.08 * Math.min(3, Math.log2(long / p.long));
      cost += 0.05 * clamp(usual + 4 - a.loud, 0, 24) + (p.struck ? 0.5 * (1 - a.struck) : 0) + 0.45 * Math.min(4, used.get(a.id) ?? 0) - (favour.has(a.id) ? 2.5 : 0);
      return { a, tune, cost };
    }).sort((x, y) => x.cost - y.cost).slice(0, KEEP);
  });
  let best = rows[0].map((x) => x.cost);
  const back = [];
  for (let k = 1; k < rows.length; k++) {
    const from = [], next = rows[k].map((y) => {
      let [top, j] = [Infinity, 0];
      rows[k - 1].forEach((x, i) => { const c = best[i] + joined(x, y); if (c < top) { top = c; j = i; } });
      from.push(j);
      return top + y.cost;
    });
    back.push(from); best = next;
  }
  let j = best.indexOf(Math.min(...best));
  const way = [rows.at(-1)[j]];
  for (let k = back.length - 1; k >= 0; k--) way.unshift(rows[k][(j = back[k][j])]);
  for (const { a } of way) used.set(a.id, (used.get(a.id) ?? 0) + 1);
  return way;
}

/** How much a join is heard. */
export function joined({ a, tune }, { a: b, tune: moved }) {
  if (a.id === b.id) return 1.6;
  // (Two that follow each other in the song are no join at all.)
  const gap = b.at - a.at - a.n;
  if (gap >= -480 && gap < 0.12 * RATE && tune === moved) return -0.9;
  let edge = 0;
  for (let k = 1; k < BANDS - 1; k++) edge += Math.abs(a.last[k] - b.first[k]);
  const leap = a.midi !== null && b.midi !== null ? Math.abs(a.midi + tune - b.midi - moved) : 3;
  return 0.012 * Math.min(60, edge) + 0.05 * Math.max(0, leap - 2) + 0.03 * Math.abs(a.loud - b.loud) - (a.phrase >= 0 && a.phrase === b.phrase && b.at > a.at ? 0.3 : 0);
}
