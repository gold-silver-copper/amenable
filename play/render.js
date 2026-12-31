// A score as sound: everything is read onto five buses, a scene at a time; each of those is made as loud as the scene wants it against the others, bed and bass give
// way to the drums, and what comes out is pressed under a ceiling. The song may be of any loudness: it is measured, not trusted.

import { Echo, Room, clamp, db, keep, soft } from "../players/dsp.js";
import { RATE } from "../net/file.js";
import { Bass } from "../make/bass.js";
import { Reading } from "./reading.js";

const BUSES = ["voice", "bed", "drums", "bass", "fx"];
/** How far each bus lies under the whole of its scene, in dB. */
const MIX = {
  open: { voice: -4, bed: -4.5, drums: -9, bass: -9, fx: -9 }, lift: { voice: -4, bed: -7, drums: -5.5, bass: -9, fx: -9 }, hook: { voice: -4.6, bed: -8.5, drums: -4, bass: -8, fx: -16 },
  talk: { voice: -4.2, bed: -9.5, drums: -4, bass: -8, fx: -16 }, tear: { voice: -5.6, bed: -10.5, drums: -3.2, bass: -7.5, fx: -16 }, tune: { voice: -4.4, bed: -8.5, drums: -5, bass: -8.5, fx: -14 },
  half: { voice: -5, bed: -9, drums: -4.6, bass: -6, fx: -14 }, breath: { voice: -2.5, bed: -7, drums: -13, bass: -14, fx: -9 }, sprint: { voice: -5.4, bed: -10, drums: -3.2, bass: -8, fx: -16 }, out: { voice: -4, bed: -5, drums: -9, bass: -10, fx: -9 },
};
/** How loud a scene is, dB, by its heat. */
const loudness = (heat) => -26 + 17.7 * heat ** 0.75;
/** What is softer than this is nothing that was meant: of a voice more is only what the net let through. And how far each may be turned up, dB. */
const SILENT = { voice: -34, bed: -46, drums: -46, bass: -46, fx: -60 }, MOST = { voice: 13, bed: 14, drums: 14, bass: 14, fx: 26 }, CEILING = 0.92;

/** How loud a stretch is to an ear, dB: its lows for less, its top for more, and only while there is something (after ITU-R BS.1770). */
export function loud(l, r, n) {
  const block = Math.round(0.2 * RATE), a = 1 - keep(1 / (2 * Math.PI * 70), RATE), b = 1 - keep(1 / (2 * Math.PI * 1500), RATE), all = [];
  let [x, y, u, v, e] = [0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) {
    x += (l[i] - x) * a; y += (r[i] - y) * a;
    const p = l[i] - x, q = r[i] - y;
    u += (p - u) * b; v += (q - v) * b;
    const s = p + 0.58 * (p - u), t = q + 0.58 * (q - v);
    e += s * s + t * t;
    if (i % block === block - 1) { all.push(e / block); e = 0; }
  }
  if (!all.length) return -100;
  const top = Math.max(...all), own = all.filter((z) => z > top * 0.05);
  return top > 1e-10 ? 10 * Math.log10(own.reduce((s, z) => s + z, 0) / own.length) : -100;
}

/** Plays a score (make/write.js) of a song (listen/index.js): a generator that yields how far it is and returns `{ l, r, levels }`. */
export function* render(score, heard) {
  const { events, notes, scenes, frames, last, step } = score, { stems } = heard, l = new Float32Array(frames), r = new Float32Array(frames), longest = Math.max(...scenes.map((s) => s.n)) + frames - last;
  const side = () => ({ l: new Float32Array(longest), r: new Float32Array(longest), from: 0 }), bus = Object.fromEntries([...BUSES, "room", "echo", "wet"].map((name) => [name, side()]));
  const hall = new Room(RATE, 2.1, 0.45, 1.05), delay = new Echo(RATE, (3 * step) / RATE, 0.42), bass = new Bass(score.grown, 4 * step), levels = [];
  let [active, next, note, env] = [[], 0, 0, 0], was = null;
  for (const [k, scene] of scenes.entries()) {
    const from = scene.f, to = k === scenes.length - 1 ? frames : from + scene.n, n = to - from, room = bus.room, echo = bus.echo;
    for (const b of Object.values(bus)) { b.l.fill(0, 0, n); b.r.fill(0, 0, n); b.from = from; }
    while (events[next]?.f < to) active.push(new Reading(events[next++], stems));
    let more = 0;
    for (const [i, v] of active.entries()) { if (v.run(bus[v.e.bus], room, echo, from, to)) active[more++] = v; if (!(i & 63)) yield (0.9 * (from + (n * 0.7 * i) / active.length)) / frames; }
    active.length = more;
    for (let at = from; at < to;) { while (notes[note]?.f <= at) bass.note(notes[note++]); const end = Math.min(to, notes[note]?.f ?? to); bass.run(bus.bass.l, bus.bass.r, at - from, end - from); at = end; }
    // The echo is heard by the room too.
    delay.run(echo.l, echo.r, bus.wet.l, bus.wet.r, 0, n);
    for (let i = 0; i < n; i++) { room.l[i] += 0.3 * bus.wet.l[i]; room.r[i] += 0.3 * bus.wet.r[i]; }
    hall.run(room.l, room.r, bus.wet.l, bus.wet.r, 0, n);
    yield (0.9 * (from + 0.85 * n)) / frames;

    // ---- The desk ----
    const goal = loudness(scene.heat), want = MIX[scene.name], found = Object.fromEntries(BUSES.map((b) => [b, loud(bus[b].l, bus[b].r, n)])), now = {};
    for (const b of BUSES) {
      // (Where nobody leads, whoever accompanies does.)
      const lift = b === "bed" && (found.voice < SILENT.voice || !score.sung) ? 3.5 : 0;
      now[b] = found[b] < SILENT[b] ? Math.min(1, was?.[b] ?? 1) : db(clamp(goal + want[b] + lift - found[b], -26, MOST[b]));
    }
    const mixed = side_(n), first = was ?? now, over = Math.min(n, 960), up = 1 - keep(0.0008, RATE), down = 1 - keep(0.085, RATE), { voice, bed, drums, bass: low, fx, wet } = bus;
    for (let i = 0; i < n; i++) {
      const x = i < over ? i / over : 1, g = (b) => first[b] + (now[b] - first[b]) * x;
      const gd = g("drums"), dl = soft(1.15 * drums.l[i] * gd), dr = soft(1.15 * drums.r[i] * gd), peak = Math.max(Math.abs(dl), Math.abs(dr));
      env += (peak - env) * (peak > env ? up : down);
      const gv = g("voice") / (1 + 0.3 * env), gb = g("bed") / (1 + 1.1 * env), gl = g("bass") / (1 + 1.7 * env), gf = g("fx") / (1 + 0.5 * env), gw = ((g("voice") + g("bed")) / 2) / (1 + 0.6 * env);
      mixed.l[i] = dl + voice.l[i] * gv + bed.l[i] * gb + low.l[i] * gl + fx.l[i] * gf + wet.l[i] * gw;
      mixed.r[i] = dr + voice.r[i] * gv + bed.r[i] * gb + low.r[i] * gl + fx.r[i] * gf + wet.r[i] * gw;
    }
    const all = loud(mixed.l, mixed.r, Math.min(n, scene.n)), gain = all < -60 ? (was?.all ?? 1) : db(clamp(goal - all, -9, 9)), before = was?.all ?? gain;
    for (let i = 0; i < n; i++) { const g = before + (gain - before) * (i < over ? i / over : 1); l[from + i] = mixed.l[i] * g; r[from + i] = mixed.r[i] * g; }
    was = { ...now, all: gain };
    levels.push({ name: scene.name, goal, found, all });
    yield (0.9 * to) / frames;
  }
  yield* pressed(l, r, frames);
  return { l, r, levels };
}
const side_ = (n) => ({ l: new Float32Array(n), r: new Float32Array(n) });

/** What stands out is rounded, and what would still go over the ceiling is turned down just before it does. */
function* pressed(l, r, n) {
  const need = new Float32Array(n), knee = 0.75, round = (x) => { const a = Math.abs(x); return a <= knee ? x : Math.sign(x) * (knee + 0.45 * soft((a - knee) / 0.45)); };
  for (let i = 0; i < n; i++) {
    if (!(Math.abs(l[i]) < 1e4)) l[i] = 0;
    if (!(Math.abs(r[i]) < 1e4)) r[i] = 0;
    l[i] = round(l[i]); r[i] = round(r[i]);
    const top = Math.max(Math.abs(l[i]), Math.abs(r[i]));
    need[i] = top > CEILING ? CEILING / top : 1;
  }
  yield 0.94;
  // Down within three thousandths of a second before a peak, and up again in a tenth after it.
  const attack = 1 / (0.003 * RATE), back = 1 - keep(0.07, RATE);
  for (let i = n - 2; i >= 0; i--) need[i] = Math.min(need[i], need[i + 1] + attack);
  for (let i = 1; i < n; i++) need[i] = Math.min(need[i], need[i - 1] + (1 - need[i - 1]) * back);
  yield 0.97;
  const out = Math.min(n, RATE);
  for (let i = 0; i < n; i++) { const g = need[i] * Math.min(1, i / 240) * (n - i < out ? (n - i) / out : 1); l[i] *= g; r[i] *= g; }
}
