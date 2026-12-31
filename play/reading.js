// A stretch of sound being read: of the song's stems or of any tape, at any speed, either way round, along the beats of a song that drifts, round
// and round in a held note, slowed to a stop. Everything in a remix that is not bass is one of these.

import { Svf, clamp, sine } from "../players/dsp.js";
import { RATE } from "../net/file.js";

/** Frames worked at once. */
export const PART = 128;
const pos = new Float64Array(PART), two = new Float64Array(PART), mix = new Float64Array(PART), L = new Float64Array(PART), R = new Float64Array(PART);

/** Adds a sound read at `pos` to L and R, times `mix` if that is asked for. */
function fetch({ l, r, g }, p, n, mixed) {
  const last = l.length - 3;
  for (let i = 0; i < n; i++) {
    const at = p[i], k = at | 0;
    if (at < 1 || k > last) continue;
    const t = at - k, m = mixed ? g * mix[i] : g;
    if (t === 0) { L[i] += l[k] * m; R[i] += r[k] * m; continue; }
    const a = l[k - 1], b = l[k], c = l[k + 1], d = l[k + 2], e = r[k - 1], f = r[k], h = r[k + 1], j = r[k + 2], u = 0.5 * t;
    L[i] += (b + u * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))) * m;
    R[i] += (f + u * (h - e + t * (2 * e - 5 * f + 4 * h - j + t * (3 * (f - h) + j - e)))) * m;
  }
}

/**
 * An event: `f` and `n`, its frame and frames; `src`, a stem's name or `{ l, r }`; `at`, the sample it is read from, `rate` how fast, going over to `to` by its end, or
 * `way`, the places it passes every `stride` frames; `rev` backwards; `gain`, `pan` (-1 to 1); let in over `into` frames and out over `edge`; `lp` and `hp`, filters from
 * one pitch to another; `room` and `echo`, how much those hear; `crush`, so many samples one; `wow`, how far its reel is out of round (samples); `loop`, `[from, to, over]`.
 */
export class Reading {
  constructor(e, stems) {
    this.e = e; this.i = 0; this.from = typeof e.src === "string" ? stems.of[e.src] : [{ l: e.src.l, r: e.src.r, g: 1 }];
    const pan = clamp(e.pan ?? 0, -1, 1); this.gl = (e.gain ?? 1) * Math.min(1, 1 - pan); this.gr = (e.gain ?? 1) * Math.min(1, 1 + pan);
    this.low = e.lp ? [new Svf(RATE), new Svf(RATE)] : null; this.high = e.hp ? [new Svf(RATE), new Svf(RATE)] : null;
  }
  /** Adds its next frames, up to `to`, to a bus and to what the room and the echo hear. Says whether there is more. */
  run(bus, room, echo, from, to) {
    const { e } = this;
    for (let a = Math.max(from, e.f); a < to && this.i < e.n;) { const n = Math.min(PART, to - a, e.n - this.i); this.part(bus, room, echo, a - bus.from, n); a += n; }
    return this.i < e.n;
  }
  place(n) {
    const { e, i } = this, { way, stride, at, rate = 1, to = rate, wow = 0, crush = 1 } = e;
    if (way) {
      const last = way.length - 2;
      for (let k = 0; k < n; k++) { const x = (i + k) / stride, s = Math.min(last, x | 0); pos[k] = way[s] + (way[s + 1] - way[s]) * (x - s); }
    } else {
      const sign = e.rev ? -1 : 1, bend = (to - rate) / (2 * e.n);
      for (let k = 0; k < n; k++) { const x = i + k; pos[k] = at + sign * x * (rate + bend * x); }
    }
    if (wow) for (let k = 0; k < n; k++) { const t = (e.f + i + k) / RATE; pos[k] += wow * (sine(0.55 * t) + 0.35 * sine(2.3 * t + 0.2) + 0.06 * sine(7.1 * t)); }
    if (crush > 1) for (let k = 0; k < n; k++) pos[k] = Math.floor(pos[k] / crush) * crush;
    if (!e.loop) return false;
    const [a, b, over] = e.loop, long = b - a;
    let mixed = false;
    for (let k = 0; k < n; k++) {
      let p = pos[k];
      if (p >= b) p = a + ((p - a) % long);
      const x = (p - (b - over)) / over;
      pos[k] = p; mix[k] = 1;
      if (x > 0) { two[k] = p - long; mix[k] = 1 - x; mixed = true; } else two[k] = 0;
    }
    return mixed;
  }
  part(bus, room, echo, at, n) {
    const { e, i, gl, gr } = this, { into = 72, edge = 240 } = e, done = i / e.n;
    L.fill(0, 0, n); R.fill(0, 0, n);
    const looped = this.place(n);
    for (const x of this.from) fetch(x, pos, n, looped);
    // (Where a loop closes, its end is heard over its beginning, and fades.)
    if (looped) { for (let k = 0; k < n; k++) mix[k] = 1 - mix[k]; for (const x of this.from) fetch(x, two, n, true); }
    const curve = ([a, b = a]) => a * (b / a) ** done;
    if (this.low) { const [p, q] = this.low; p.set(curve(e.lp), e.res ?? 0.8); q.match(p); for (let k = 0; k < n; k++) { L[k] = p.run(L[k]); R[k] = q.run(R[k]); } }
    if (this.high) { const [p, q] = this.high; p.set(curve(e.hp), 0.75); q.match(p); for (let k = 0; k < n; k++) { p.run(L[k]); q.run(R[k]); L[k] = p.high; R[k] = q.high; } }
    const { l, r } = bus, wet = e.room ?? 0, again = e.echo ?? 0, left = e.n - i, swell = e.swell ?? null;
    for (let k = 0; k < n; k++) {
      let g = 1;
      if (i + k < into) g = (i + k) / into;
      if (left - k < edge) g *= (left - k) / edge;
      if (swell !== null) { const x = (i + k) / e.n; g *= swell > 0 ? x ** swell : (1 - x) ** -swell; }
      const x = L[k] * g * gl, y = R[k] * g * gr;
      l[at + k] += x; r[at + k] += y;
      if (wet) { room.l[at + k] += x * wet; room.r[at + k] += y * wet; }
      if (again) { echo.l[at + k] += x * again; echo.r[at + k] += y * again; }
    }
    this.i += n;
  }
}
