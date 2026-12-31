// The scissors for the recording itself: the singer is cut where he begins a note, and what is not cut goes on as he sang it.
import { join, phrase, rest } from "../music/index.js";
import { q } from "../music/time.js";
import { drawn, piece } from "./beats.js";

/** What may be done to a singer, and to a whole record: `[what, how likely]`. */
const DEEDS = {
  gentle: [["two", 4], ["three", 3], ["back", 1], ["hold", 2]],
  singer: [["two", 3], ["three", 3], ["four", 3], ["stairs", 2], ["back", 2], ["hold", 2], ["gate", 2], ["slow", 1], ["high", 1]],
  record: [["four", 3], ["six", 2], ["back", 2], ["stairs", 2], ["before", 5], ["gate", 1], ["low", 1], ["slow", 1], ["two", 3]],
};
/**
 * A take cut to pieces that still says what it said: `starts` are the beats something begins on in it, and only there is it cut (none: anywhere on an eighth). `wild`, 0 to 1, is how
 * often; between two cuts it is left alone for `calm` beats at least.
 */
export function cut(take, rand, { wild = 0.4, deeds = "singer", starts = null, calm = 1, bar = 4 } = {}) {
  const len = Number(take.len), out = [], begins = starts && new Set(starts.map((x) => Math.round(x * 2)));
  let at = 0, since = 0, kept = 0;
  const keep = (to) => { if (to > kept) out.push(take.slice(q(kept), q(to))); kept = to; };
  while (at < len) {
    const last = at % (4 * bar) >= 4 * bar - 2, can = since >= calm && (!begins || begins.has(Math.round(at * 2))), wants = can && rand.chance(Math.min(0.95, wild * (last ? 1.6 : 0.75)));
    if (!wants) { at += 0.5; since += 0.5; continue; }
    const what = drawn(rand, DEEDS[deeds]), left = len - at, one = Math.min(left, rand.pick(0.5, 1, 1)), two = Math.min(left, 2);
    const made = {
      two: () => piece(take, at, { long: one, times: 2 }), three: () => piece(take, at, { long: one, times: 3 }), four: () => piece(take, at, { long: Math.min(left, 1), times: 4 }), six: () => piece(take, at, { long: Math.min(left, 1), times: 6 }),
      hold: () => join(piece(take, at, { long: two / 2, times: 2 }), piece(take, at, { long: two / 2, times: 4 })), back: () => piece(take, at, { long: Math.min(left, 1), back: true }),
      stairs: () => piece(take, at, { long: two, times: rand.pick(4, 6, 8), climb: rand.pick(7, 12, -12) }), slow: () => piece(take, at, { long: two, slow: 2 }), high: () => piece(take, at, { long: one, up: 12, times: 2 }), low: () => piece(take, at, { long: Math.min(left, 1), up: -12 }),
      gate: () => join(...Array.from({ length: two * 4 }, (_, i) => (i % 4 === 3 ? rest(1 / 4) : take.slice(q(at + i / 4), q(at + (i + 1) / 4))))),
      before: () => piece(take, Math.max(0, at - rand.pick(0.5, 1, 2)), { long: one }),
    }[what]();
    keep(at); out.push(made); at += Number(made.len); kept = at; since = 0;
  }
  keep(len);
  return join(...out);
}

/** A syllable as an instrument: `at` is where it begins on its take, `midi` what was sung there. Gives a line played on it: `notes` are `{ at, long, midi }`. */
export function syllable({ take, midi }, notes, len) {
  const events = [];
  for (const e of notes) {
    let up = e.midi - midi;
    while (up > 8) up -= 12;
    while (up < -8) up += 12;
    // (A take has so much of it: a note is no longer than that.)
    const long = Math.min(e.long, (Number(take.len) / 2 ** (up / 12)) * 0.95);
    for (const x of piece(take, 0, { long: Math.max(1 / 8, Math.round(long * 48) / 48), up, loud: e.vel ?? 0.9 }).events) events.push({ ...x, at: x.at.plus(q(e.at)) });
  }
  return phrase(events.filter((e) => e.at < len), len);
}
