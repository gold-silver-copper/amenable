// From a program and its commits to a song: every commit is a section, and its text is run and played as it stands. A line that a
// commit leaves as it was goes on through it, held notes and all; one that is changed comes in where the bar has got to.

import * as MAKERS from "../players/index.js";
import { echo, room, song, through } from "../music/index.js";
import { join } from "../music/phrase.js";
import { asked } from "../players/dsp.js";
import { perform, write } from "../music/song.js";
import { view } from "../engine/view.js";
import { HOUSE, MASTER } from "./house.js";
import { Voice, begin, placed, points, run } from "./kit.js";

/** An instrument as its code names it, on the desk its genre has. */
function player({ who, args }, house) {
  const own = { ...house[who], ...house[`${who} ${args[0]}`] }, last = args.at(-1), named = last && typeof last === "object" && !Array.isArray(last);
  return MAKERS[who](...(named ? args.slice(0, -1) : args), { ...own, ...(named && last) });
}
/** What a line comes to, whoever wrote it and wherever: two that sound the same are the same. */
const print = (line) => JSON.stringify([`${line.len}`, line.events], (name, x) => (name === "src" ? undefined : x));
/** The numbers of all that sounds of a line, and of what is on its tapes. */
const numbers = (line) => line.events.flatMap((e) => [e.src?.from ?? -1, ...(e.tape?.beat ? e.tape.beat.events.map((s) => s.src?.from ?? -1) : [])]);
/** A number as one writes it: a third is 1/3. */
const written = (x) => { if (typeof x !== "number" || Number.isInteger(x)) return String(x).slice(0, 12); for (let d = 2; d <= 16; d++) if (Math.abs(x * d - Math.round(x * d)) < 1e-9) return `${Math.round(x * d)}/${d}`; return x.toFixed(2); };
/** Where points stand `x` of the way through them. */
const along = (all, x) => { const at = Math.min(1, Math.max(0, x)) * (all.length - 1), i = Math.max(0, Math.min(all.length - 2, Math.floor(at))); return all.length > 1 ? all[i] + (all[i + 1] - all[i]) * (at - i) : all[0]; };
/** Bars that a line of its own length may have to be in the round: any other begins as it is asked for. */
const ROUNDS = [1, 2, 4, 8, 16];

/** What plays a voice's line, with all that is drawn over it. */
function drawn(voice, line, curves) {
  if (Object.keys(voice.said).length) line = line.map((e) => (e.hit || e.tape ? e : { ...e, ...voice.said, ...(e.tone && { tone: e.tone }) }));
  for (const { what, how, site } of voice.drawn) {
    const all = points(typeof how[0] === "function" ? how[0] : how.flat(), Math.min(128, Math.max(8, Math.ceil(2 * line.len))));
    line = typeof how[0] === "function" ? line.how({ [what]: all }) : line.curve({ [what]: all });
    if (site !== undefined) curves.push({ site, all, long: Number(line.len), round: true });
  }
  return line;
}

/** Commits, each `{ bars, bar, why, drop, text }`, as a song. One that is `unfinished` is seen and not run: what was there before it plays on. */
export function told({ title, commits, kind = "breakcore" }, { master = MASTER, house = HOUSE } = {}) {
  const sounds = begin(), all = [];
  for (const [k, c] of commits.entries()) {
    try { all.push({ ...c, k, ...(c.unfinished ? all.at(-1) && { names: all.at(-1).names, sites: [], hush: 0 } : run(c.text, `commit-${k + 1}`)) }); }
    catch (e) { throw Object.assign(e, { message: `${commits.length > 1 ? `"${c.why}", ` : ""}${e.row ? `row ${e.row}: ` : ""}${e.message}` }); }
  }
  /** Who plays in a text, each by his first name. */
  const voices = ({ names }) => { const seen = new Set(); return Object.entries(names).filter(([, x]) => x instanceof Voice && (x.notes || x.drums.length) && !seen.has(x) && seen.add(x)); };
  // Each instrument has a strip of its own: who is exchanged for another leaves his and it rings on.
  const players = {}, strips = new Map(), strip = (name, x) => {
    const key = JSON.stringify([name, x.who, x.args]);
    if (!strips.has(key)) { let own = name; for (let i = 2; own in players; i++) own = `${name}_${i}`; players[own] = player(x, house); strips.set(key, own); }
    return strips.get(key);
  };
  for (const c of all) for (const [name, x] of voices(c)) strip(name, x);
  const [{ names: first }] = all, { bpm = 120, key = "a minor", meter = 4 } = first, desked = (names, kind) => Object.values(names).find((x) => x?.desk === kind)?.is;
  const space = desked(first, "room"), delay = desked(first, "echo");
  const desk = { ...(space && { room: room({ over: 180, ...space }) }), ...(delay && { echo: echo({ ...delay, ...(space && { into: { room: -12 } }) }) }) };

  // How long each knob stands as it is: its t goes from 0 to 1 over just that.
  const standing = new Map();
  for (const c of all) for (const [name, x] of voices(c)) for (const [what, { how }] of x.knobs) {
    const id = `${name}.${what}`, is = typeof how === "function" ? JSON.stringify(points(how, 8)) : JSON.stringify(how), runs = standing.get(id) ?? standing.set(id, []).get(id), last = runs.at(-1);
    if (last?.is === is && last.to === c.bar) last.to = c.bar + c.bars; else runs.push({ is, from: c.bar, to: c.bar + c.bars });
  }

  // ---- What a page may light: places in each text, by the number a sound has ----
  const marks = [], known = new Map(), at = all.map(() => []), curves = [];
  const place = (k, mark) => {
    const { sites } = all[k], spot = (s) => { const site = sites[Array.isArray(s) ? s[0] : s]; if (!site) return null; const part = Array.isArray(s) ? site.parts?.[s[1]] : null; return part ?? [site.at, site.end]; }, input = (f, i) => { const x = sites[f]?.inputs?.[i]; return x ? [x.at, x.end] : null; };
    const { at, by, has } = placed(mark), is = { l: at.map(spot).filter(Boolean), c: by.map(spot).filter(Boolean), v: has.map(([f, i, v]) => { const p = input(f, i); return p && [...p, written(v)]; }).filter(Boolean) };
    if (mark.step) Object.assign(is, { s: mark.step, i: [input(mark.site, 0), input(mark.site, 1)] });
    const key = JSON.stringify(is);
    if (!known.has(key)) known.set(key, marks.push(is) - 1);
    return known.get(key);
  };
  const shows = (k, slot, now) => { if (slot >= 0 && now >= 0 && sounds[now]) at[k].push(slot, place(k, sounds[now])); };

  // ---- The sections ----
  let base = 0;
  /** What each voice plays, and since which bar. */
  const playing = new Map(), sections = [];
  for (const c of all) {
    const { names, bar, bars, k } = c, scene = {}, sweep = {}, move = {}, awake = new Set();
    if (c.drop || c.anew) { base = bar; playing.clear(); }
    for (const [name, x] of voices(c)) {
      if (x.stopped) continue;
      const lane = strip(name, x), said = [];
      awake.add(name);
      if (x.drums.length) { const line = x.line(bar - base, bars); scene[lane] = line; if (!c.unfinished) for (const n of numbers(line)) shows(k, n, n); }
      else {
        const line = drawn(x, x.line(), said), is = JSON.stringify([x.who, x.args, print(line)]);
        let it = playing.get(name);
        if (it?.is !== is) {
          const round = ROUNDS.includes(line.len / meter), gone = round ? ((bar - base) * meter) % line.len : 0;
          it = { is, line: through(gone ? join(line.skip(gone), line.take(gone)) : line), numbers: numbers(line), from: round ? base : bar };
          playing.set(name, it);
        }
        scene[lane] = it.line;
        if (!c.unfinished) numbers(line).forEach((n, i) => shows(k, it.numbers[i], n));
        for (const { site, all: pts, long } of said) { const s = c.sites[site]; if (s) curves.push({ k, p: [s.at, s.end], t: s.inputs[0] && [s.inputs[0].at, s.inputs[0].end], a: it.from, n: long / meter, round: 1, y: thin(pts) }); }
      }
      for (const [what, { how, site }] of x.knobs) {
        const own = standing.get(`${name}.${what}`).find((r) => r.from <= bar && r.to > bar), long = own.to - own.from, many = Math.min(63, 2 * bars);
        const curve = typeof how === "function" ? points(how, Math.min(256, 8 * long)) : points(how, 1);
        const goes = curve.length > 1 ? Array.from({ length: many + 1 }, (_, i) => along(curve, (bar - own.from + (bars * i) / many) / long)) : curve;
        if (what === "filter") sweep[lane] = goes; else (move[lane] ??= {})[what] = goes;
        const s = c.sites[site];
        if (s) curves.push({ k, p: [s.at, s.end], t: s.inputs[0] && [s.inputs[0].at, s.inputs[0].end], a: own.from, n: long, y: thin(curve) });
      }
    }
    for (const name of playing.keys()) if (!awake.has(name)) playing.delete(name);
    const again = desked(names, "echo")?.again;
    if (delay && again !== undefined && again !== delay.again) (move.echo ??= {}).again = [again];
    sections.push({ name: c.why.slice(0, 40), bars, heat: names.heat ?? 0.7, key: names.key ?? key, pace: (names.bpm ?? bpm) / bpm, gap: c.hush, sweep, move, ...((names.meter ?? 4) !== 4 || meter !== 4 ? { meter: names.meter ?? 4 } : {}), ...scene });
  }
  return song({ title, kind, bpm, key, meter, players, master, light: JSON.stringify({ marks, at, curves }), ...((space || delay) && { desk }) }, function* () { yield* sections; });
}
/** A curve with no more points than an eye needs. */
const thin = (all) => { const many = Math.min(48, all.length - 1); return Array.from({ length: many + 1 }, (_, i) => Math.round(100 * along(all, many ? i / many : 0)) / 100); };

/** A tape of drums as plain numbers, for whoever plays it somewhere else. */
const bare = (all) => { const known = new Map(); return all.map(({ src, ...e }) => { if (!e.tape || e.tape.song) return e; if (!known.has(e.tape)) { const { beat, kit, worn, room, bpm, print } = e.tape; known.set(e.tape, { kit, worn, room, bpm, print, beat: { len: Number(beat.len), events: beat.events.map(({ src, ...s }) => ({ ...s, at: Number(s.at), dur: Number(s.dur) })) } }); } return { ...e, tape: known.get(e.tape) }; }); };
/**
 * Commits as something to be played, and something to be shown: `{ score, view }`, both nothing but numbers and words. So a text runs in one place, and what it
 * comes to is played in another that has the song, and that no text ever sees. `seed` is what the drummers draw from.
 */
export function played(what, seed = "remix/1", on = undefined) {
  const made = write(() => told(what), seed), { light, ...score } = perform(made, 48000, on ? { on } : {}), who = Object.fromEntries(score.players.map((name) => { const { name: maker, given } = asked.get(made.players[name].make); return [name, [maker, given]]; }));
  return { view: view({ ...score, light }), score: { ...score, events: bare(score.events), who, master: made.master } };
}
/** That as the renderer takes it: `[score, song]`. `tape` is the song that was dropped. */
export function staged(score, tape) {
  const players = Object.fromEntries(score.players.map((name) => { const [maker, given] = score.who[name]; if (!Object.hasOwn(MAKERS, maker) || ["player", "Poly"].includes(maker)) throw new TypeError(`nobody is called ${maker}`); return [name, MAKERS[maker](...given)]; }));
  return [{ ...score, tape }, { players, master: score.master }];
}
