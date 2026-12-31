// Takes of the recording that fit the band: each of its beats exactly as long as the band's, and in tune with it. A take is a
// tape (players/tape.js), so it can be cut, turned round and climbed with like any other: that is all the band knows of it.
//
//   const takes = takesOf(heard, { rate, bpm, double })
//   takes.of("voice", 32, 16, { up: 3 })     sixteen of the song's beats from its 33rd on, three semitones up, as a phrase
import { phrase } from "../music/index.js";
import { q } from "../music/time.js";
import { Biquad, clamp, db, soft } from "../players/dsp.js";
import { quantile, rms } from "../ear/looks.js";

/** Samples from one look at how far off it is to the next, over which one place goes into another, and that are compared to find a place that is like it. */
const LOOK = 240, ACROSS = 420, LIKE = 720;
/** How far from its place the sound may be (s) before it is put right. */
const OFF = 0.011;

/**
 * So much of a recording that its beat `b` (not a whole number, maybe) lies at `(b - from) * perBeat`, played `speed` times as fast as it was: so much higher too. What the
 * beat needs beyond that is found by going on, now and then, from a place near by that sounds as if it were the next.
 */
export function retimed({ l, r }, beats, from, many, perBeat, speed, gain = 1) {
  const n = Math.round(many * perBeat), L = new Float32Array(n + 2), R = l === r ? L : new Float32Array(n + 2), last = l.length - 3;
  const place = (i) => { const b = from + i / perBeat, k = clamp(Math.floor(b), 0, beats.length - 2); return beats[k] + (beats[k + 1] - beats[k]) * (b - k); };
  const read = (x, p) => { if (p < 1 || p > last) return 0; const k = p | 0, t = p - k, a = x[k - 1], b = x[k], c = x[k + 1], d = x[k + 2]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
  const mono = (p) => { const k = Math.round(p); return k < 0 || k >= l.length ? 0 : l[k] + r[k]; };
  const far = OFF * 48000 * speed;
  /** Of the places about `to` the one from which it goes on most as it does from `p`. */
  const next = (p, to) => {
    let [best, score] = [to, -Infinity];
    const look = (center, reach, step, grain) => {
      for (let d = -reach; d <= reach; d += step) {
        const c = center + d;
        let [xy, xx, yy] = [0, 1e-9, 1e-9];
        for (let i = 0; i < LIKE; i += grain) { const x = mono(p + i * speed), y = mono(c + i * speed); xy += x * y; xx += x * x; yy += y * y; }
        const s = xy / Math.sqrt(xx * yy) - (0.12 * Math.abs(c - to)) / far;
        if (s > score) { score = s; best = c; }
      }
    };
    look(to, Math.round(0.8 * far), 5, 6); look(best, 4, 1, 3);
    return best;
  };
  const put = (p, i, m, a, b) => { for (let k = 0; k < m && i + k < n; k++) { const g = gain * (a + (b - a) * (k / m)), at = p + k * speed; L[i + k] += g * read(l, at); if (R !== L) R[i + k] += g * read(r, at); } };
  let p = place(0);
  for (let i = 0; i < n;) {
    const off = p - place(i);
    if (Math.abs(off) > far) {
      const to = next(p, place(i) - 0.45 * far * Math.sign(off));
      put(p, i, ACROSS, 1, 0); put(to, i, ACROSS, 0, 1);
      p = to + ACROSS * speed; i += ACROSS;
    } else { put(p, i, LOOK, 1, 1); p += LOOK * speed; i += LOOK; }
  }
  return [L, R];
}

/** What is done to a take after it is made. */
const COLOURS = {
  plain: null,
  // Over the telephone.
  phone: (rate) => ({ filters: [["high", 420, 0.9], ["low", 3100, 0.9]], drive: 3 }),
  // A cassette that has lain in the sun.
  worn: (rate) => ({ filters: [["high", 90, 0.7], ["low", 5200, 0.6], ["peak", 900, 0.8, 3]], drive: 1.8, wow: true }),
  // Only what stands over a bass that somebody else plays.
  light: (rate) => ({ filters: [["high", 170, 0.7], ["high", 170, 0.7]] }),
  torn: (rate) => ({ filters: [["high", 200, 0.7], ["peak", 1800, 0.7, 4]], drive: 6 }),
};
function coloured(sides, colour, rate) {
  const { filters = [], drive = 0, wow = false } = COLOURS[colour](rate), out = sides[0] === sides[1] ? [sides[0]] : sides;
  for (const x of out) {
    const all = filters.map((f) => new Biquad(rate, ...f)), was = rms(x);
    for (let i = 0; i < x.length; i++) { let y = x[i]; for (const f of all) y = f.run(y); x[i] = drive ? soft(y * drive * 2) / (drive ** 0.7 * 2) : y; }
    const now = rms(x);
    if (drive && now > 1e-9) { const g = Math.min(4, was / now) * 0.9; for (let i = 0; i < x.length; i++) x[i] *= g; }
    if (wow) { const y = x.slice(); for (let i = 0; i < x.length; i++) { const p = i - 60 - 48 * Math.sin((2 * Math.PI * 0.7 * i) / rate) - 9 * Math.sin((2 * Math.PI * 5.3 * i) / rate); x[i] = p < 1 ? 0 : y[p | 0] + (y[(p | 0) + 1] - y[p | 0]) * (p - (p | 0)); } }
  }
  return [out[0], out.at(-1)];
}

/** How loud a player at 0 dB is (test/level.js of Muzyka: -17), and so a take. */
const USUAL = db(-17);

/** The recording as takes for a band that plays at `bpm`, `double` of its beats to one of the song's. */
export function takesOf(heard, { rate = 48000, bpm, double }) {
  const { beats, song, voice, drums, tuning } = heard, perBeat = (double * 60 * rate) / bpm, made = new Map();
  const loudness = (x) => { const all = []; for (let i = 0; i + 9600 <= x.l.length; i += 9600) all.push(0.5 * (rms(x.l, i, i + 9600) + rms(x.r, i, i + 9600))); const top = quantile(all, 0.95), on = all.filter((y) => y > 0.15 * top); return on.length ? quantile(on, 0.7) : 0; };
  // The band of the recording without its singer and its drummer: made where it is asked for.
  const less = (from, to) => { const cut = (x) => x.subarray(from, to), out = [cut(song.l).slice(), cut(song.r).slice()]; for (const t of [voice, drums]) [t.l, t.r].forEach((x, s) => { const o = out[s]; for (let i = 0; i < o.length; i++) o[i] -= x[from + i]; }); return { l: out[0], r: out[1] }; };
  const gains = { song: USUAL / (loudness(song) || 1), voice: Math.min(30, USUAL / (loudness(voice) || 1)) };
  gains.rest = gains.song * 1.15;
  /** The sound of so many beats of a source. */
  const sound = (what, from, many, up, colour) => {
    const speed = 2 ** ((up - tuning) / 12), shift = (() => { if (what !== "rest") return null; const a = Math.max(0, Math.floor(beatAt(from) - 9600)), b = Math.min(song.l.length, Math.ceil(beatAt(from + many) + 9600)); return { a, x: less(a, b) }; })();
    const x = shift ? shift.x : what === "voice" ? voice : song, at = shift ? beats.map((b) => b - shift.a) : beats, sides = retimed(x, at, from, many, perBeat, speed, gains[what]);
    return colour === "plain" ? sides : coloured(sides, colour, rate);
  };
  const beatAt = (b) => { const k = clamp(Math.floor(b), 0, beats.length - 2); return beats[k] + (beats[k + 1] - beats[k]) * (b - k); };
  return {
    gains, made,
    /** `many` of the song's beats from beat `from` on, as a phrase as long as they last with the band. */
    of(what, from, many, { up = 0, colour = "plain", name = "" } = {}) {
      const key = [what, from, many, up, colour].join("/"), len = q(many).times(double);
      if (!made.has(key)) {
        let own = null;
        made.set(key, Object.freeze({ take: true, id: key, name: name || what, beat: { len }, bpm, sound: () => (own ??= sound(what, from, many, up, colour)) }));
      }
      return phrase([{ at: q(0), dur: len, tape: made.get(key), from: 0, rate: 1, rev: false, vel: 1 }], len);
    },
  };
}
