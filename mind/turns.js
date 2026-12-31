// Ways out of a phrase, for its last bar: `up` into something hotter, `down` into something cooler, `on` into more of the same, and `end`. Each says what a listener might notice,
// or nothing. `fits(next, plan, mind)` is how gladly it is taken; a way that was taken lately is not taken again soon (mind.js), so no two drops in a row are come upon alike.
import { cracks } from "./groove.js";

const ALL = ["song", "voice", "break"], TAPES = ["song", "voice"];
/** Pieces that get shorter, from step `at` on. */
const shorter = (at, len, first = 2) => { const out = []; let t = at; while (t < at + len - 1e-6) { const left = at + len - t, d = Math.min(left, first, left > 6 ? 2 : left > 3 ? 1 : left > 1.5 ? 0.5 : 0.25); out.push({ at: t, len: d, src: at }); t += d; } return out; };
/** The next phrase's first moment, backwards, so that it ends where that begins. */
const sucked = (bar, S, len, next) => { bar.clear(S - len, len, TAPES); for (const lane of TAPES) bar.lanes[lane].push({ at: S - len, len, from: next.from + len * bar.beat, back: true, room: 0.3 }); };

export const TURNS = {
  up: {
    roll: { does(bar, S, luck) {
      const from = luck.pick(0, S / 2), len = S - from;
      bar.clear(from, len, ["break"]); bar.hits = bar.hits.filter((h) => h.at < from); bar.mutes.push([from, S]);
      for (const { at } of shorter(from, len, luck.pick(1, 2))) bar.hit(at, "snare", 0.3 + (0.65 * (at - from)) / len, { kit: luck.pick("break", "metal"), semis: (luck.pick(0, 5) * (at - from)) / len, gain: 0.85 });
      bar.desk("songFloor", 500, from, len); return "a snare from far away";
    } },
    hole: { does(bar, S, luck) { const len = luck.pick(2, 4, 4, S / 2); bar.silence(S - len, len, luck.chance(0.5) ? ["voice"] : []); return "a hole"; } },
    suck: { does(bar, S, luck, next) { const len = luck.pick(4, S / 2); bar.silence(S - len, len); sucked(bar, S, len, next); return "it breathes in"; } },
    zoom: { does(bar, S, luck) {
      const len = luck.pick(S / 2, S), from = S - len, up = luck.pick(0, 7, 12);
      bar.silence(from, len, ALL); bar.lay(ALL, from, len, shorter(from, len).map((p) => ({ ...p, semis: (up * (p.at - from)) / len }))); return "one moment, closer and closer";
    } },
    lone: { fits: (next, plan, mind) => (mind.sings ? 1.2 : 0.7), does(bar, S) { bar.silence(0, S, TAPES); bar.desk("songFloor", 380, 0, 0); bar.desk("room", -4, 0, 2); return "all of them stop, but one"; } },
    count: { does(bar, S, luck) { const from = S - 8; bar.silence(from, 8, []); for (let k = from; k < S; k += luck.pick(2, 4)) bar.hit(k, "rim", 0.9, { kit: "break", echo: 0.15 }); return "it counts them in"; } },
    spin: { does(bar, S, luck) { bar.silence(S - 8, 8); bar.lay(ALL, S - 8, 6, [{ at: S - 8, len: 6, src: S - 8, back: true, ends: luck.pick(2.5, 4) }]); return "it spins the record back"; } },
    stair: { does(bar, S, luck) { const d = luck.pick(1, 2), steps = luck.pick([[0, 2, 4, 5, 7, 9, 11, 12], [0, 3, 5, 7, 10, 12, 15, 17]]); bar.silence(S - 8, 8, ALL); bar.lay(ALL, S - 8, 8, Array.from({ length: 8 / d }, (_, i) => ({ at: S - 8 + i * d, len: d, src: S - 8, semis: steps[i * d] }))); return "up the stairs"; } },
  },
  down: {
    brake: { does(bar, S, luck) { const len = luck.pick(8, S / 2, S); bar.silence(S - len, len, ALL); bar.lay(ALL, S - len, len, [{ at: S - len, len, src: S - len, ends: 0.05 }]); return "somebody stops the tape"; } },
    melt: { does(bar, S) { bar.desk("lid", 260, 0, S); bar.desk("room", -3, 0, S); return "a door shuts on it"; } },
    cut: { does(bar, S, luck) { const len = luck.pick(4, 6, S / 2); bar.lay(ALL, S - len, len, [{ at: S - len, len: 1, src: S - len, echo: 1.3, room: 0.8 }]); bar.hits = bar.hits.filter((h) => h.at < S - len + 0.5); bar.mutes.push([S - len + 1, S]); return "cut off, and it echoes"; } },
    scatter: { does(bar, S) {
      const at = S === 16 ? [0, 1, 2, 4, 6, 9, 13] : [0, 1, 2, 4, 7, 10]; bar.silence(0, S, TAPES);
      bar.lay(["break"], 0, S, at.map((k, i) => ({ at: k, len: 1, src: [0, 4, 0, 2, 4, 0, 4][i], g: 1 - 0.1 * i, semis: -i }))); bar.desk("songLid", 1800, 0, S); return "the drummer loses his way";
    } },
    last: { fits: (next, plan, mind) => (mind.sings ? 1 : 0.4), does(bar, S) { bar.silence(S / 2, S / 2, ["voice"]); return "the last word is left standing"; } },
  },
  on: {
    slam: { does: () => "" },
    fill: { does(bar, S, luck) {
      const len = luck.pick(4, 4, 8), from = S - len, kit = luck.pick("studio", "metal", "wood", "break"); bar.clear(from, len, ["break"]); bar.hits = bar.hits.filter((h) => h.at < from);
      for (let k = from; k < S; k += luck.pick(0.5, 1, 1, 1)) bar.hit(k, k - from < len / 3 ? "snare" : k - from < (2 * len) / 3 ? "tom" : "floor", luck.between(0.7, 1), { kit }); return "";
    } },
    trip: { does(bar, S, luck) { const len = luck.pick(2, 4), d = luck.pick(0.5, 1, 2 / 3); bar.lay(ALL, S - len, len, Array.from({ length: Math.round(len / d) }, (_, i) => ({ at: S - len + i * d, len: d, src: S - len }))); return ""; } },
    turned: { does(bar, S, luck) { const len = luck.pick(2, 4); bar.lay(ALL, S - len, len, [{ at: S - len, len, src: S, back: true }]); return ""; } },
    gap: { does(bar, S, luck) { const len = luck.pick(1, 2, 3); bar.silence(S - len, len, ["voice"]); return ""; } },
    sunk: { does(bar, S) { bar.lay(ALL, S - 4, 4, [{ at: S - 4, len: 4, src: S - 4, ends: 0.08 }]); return ""; } },
    sway: { does(bar, S, luck, next) { sucked(bar, S, 2, next); return ""; } },
    lean: { does(bar, S) { for (const k of [S - 3, S - 2, S - 1]) bar.hit(k, "snare", 0.6 + 0.12 * (k - S + 3), { kit: "break" }); bar.hit(cracks(S)[1], "china", 0.7, { kit: "studio" }); return ""; } },
  },
  end: {
    brake(bar, S) { bar.silence(S / 2, S / 2, TAPES); bar.lay(TAPES, S / 2, S / 2, [{ at: S / 2, len: S / 2, src: S / 2, ends: 0.03, room: 0.6 }]); bar.desk("room", -3, S / 2, 2); return "and the tape runs out"; },
    word(bar, S) { bar.lay(ALL, S - 6, 6, [{ at: S - 6, len: 2, src: S - 6, echo: 1.2, room: 1 }]); bar.hits = bar.hits.filter((h) => h.at < S - 6); bar.mutes.push([S - 4, S]); return "and it stops in the middle of a word"; },
    dark(bar, S) { bar.desk("lid", 90, 0, S); bar.desk("room", -2, 0, S); return "and the light goes out"; },
  },
};
