// Where the work is done, so that the page stays free: a song is opened once, and then takes of it are asked for, and atoms to be heard. Each piece of work has a number;
// a newer one, or a word that it is off, ends whatever goes on.

import { shortened, take } from "../bakeoff.js";
import { KINDS } from "../listen/atoms.js";
import { PARTS } from "../listen/frames.js";
import { listen, within } from "../listen/index.js";
import { mapped } from "../listen/map.js";
import { RATE, SHORTEST, Unfit, readWav } from "../net/file.js";
import { GRAIN } from "../net/parts.js";
import { wav } from "./wav.js";

const GONE = Symbol("gone"), door = new MessageChannel(), waiting = [];
door.port1.onmessage = () => waiting.shift()();
/** Lets whatever message has come be read. */
const breath = () => new Promise((done) => { waiting.push(done); door.port2.postMessage(0); });

/** The number of the work that is wanted; the net at work (net/band.js), and how it is told not to be waited for. */
let wanted = 0, band = null;
/** The songs that are still in memory, the last used last, and the most seconds of them. */
const open = new Map(), MOST = 600;
/** How long the net may say nothing, in ms, before it is given up. */
const PATIENCE = 90000;

/** Works a little at a time, says how far it is, and gives up once nobody waits for it. `names` are what it is at from which part of it on. */
async function worked(id, work, names) {
  for (let told = 0; ;) {
    const till = performance.now() + 25;
    let step;
    do { step = work.next(); if (step.done) return step.value; } while (performance.now() < till);
    if (performance.now() - told > 90) { told = performance.now(); const part = step.value || 0; postMessage({ id, stage: names.findLast(([from]) => part >= from)[1], part }); }
    await breath();
    if (id !== wanted) throw GONE;
  }
}

/** The voice and the drums of a song from the net, or null where there is none to be had: then they are guessed at (listen/stems.js). */
function told(id, { l, r }) {
  if (typeof Worker === "undefined") return Promise.resolve(null);
  return new Promise((done) => {
    let patience;
    const net = new Worker(new URL("../net/band.js", import.meta.url), { type: "module" });
    const over = (parts, why) => { clearTimeout(patience); net.terminate(); if (band?.net === net) band = null; if (why) { console.info(`The net was done without: ${why}`); postMessage({ id, without: why }); } done(parts); };
    const wait = () => { clearTimeout(patience); patience = setTimeout(() => over(null, "it fell silent"), PATIENCE); };
    band = { net, over };
    net.onmessage = ({ data }) => { wait(); if (data.part !== undefined) postMessage({ id, stage: "apart", part: data.part }); else over(data.wrong ? null : { voice: { l: data.vl, r: data.vr, grain: GRAIN }, drums: { l: data.dl, r: data.dr, grain: GRAIN } }, data.wrong); };
    net.onerror = (e) => { e.preventDefault(); over(null, e.message || "it did not start"); };
    wait();
    const [a, b] = [l.slice(), r.slice()];
    net.postMessage({ l: a, r: b }, [a.buffer, b.buffer]);
  });
}

const DOES = {
  /** Reads a song, takes it to pieces and lays them out. `file` is a WAV, or `l` and `r` are its sides. */
  async open({ id, song, file, l, r = l, quick }) {
    let cut = false;
    if (file) ({ l, r, cut } = await readWav(file, (part) => { if (id !== wanted) throw GONE; postMessage({ id, stage: "read", part }); }));
    if (id !== wanted) throw GONE;
    if (l.length < SHORTEST * RATE) throw new Unfit("That is over before it has begun: there is less than a second of it.");
    [{ l, r }] = shortened({ l, r }, null);
    let top = 0; for (let i = 0; i < l.length; i++) top = Math.max(top, Math.abs(l[i]), Math.abs(r[i]));
    if (!(top > 1e-4)) throw new Unfit("There is nothing to be heard in that file.");
    // (Room for it first.)
    let all = l.length / RATE; for (const h of open.values()) all += h.stems.length / RATE;
    for (const [name, h] of open) if (all > MOST) { open.delete(name); all -= h.stems.length / RATE; }
    const parts = quick ? null : await told(id, { l, r });
    if (id !== wanted) throw GONE;
    const heard = await worked(id, listen({ l, r }, parts), [[0, parts ? "listen" : "guess"], [0.35, "listen"], [0.85, "cut"]]), { x, y } = await worked(id, mapped(heard.atoms), [[0, "map"]]), { atoms } = heard;
    open.set(song, heard);
    const of = (Kind, f) => Kind.from(atoms, f), bars = new Map(); heard.ones.forEach((b, k) => bars.set(b, k + 1));
    const barOf = (beat) => { for (let b = Math.floor(beat); b >= 0; b--) if (bars.has(b)) return bars.get(b); return 1; };
    postMessage({ id, cut, song: { seconds: l.length / RATE, bpm: heard.bpm, key: heard.keys.name, meter: heard.meter, sung: heard.sung, guessed: heard.stems.guessed, atoms: { count: atoms.length, x, y, kind: of(Uint8Array, (a) => KINDS.indexOf(a.kind)), part: of(Uint8Array, (a) => PARTS.indexOf(a.part)), midi: of(Float32Array, (a) => a.midi ?? NaN), long: of(Float32Array, (a) => a.n / RATE), at: of(Float32Array, (a) => a.at / RATE), loud: of(Float32Array, (a) => a.loud), bar: of(Uint16Array, (a) => barOf(a.beat)) } } });
  },
  /** A take of a song that is open. */
  async take({ id, song, seed, ban, favour }) {
    const heard = open.get(song);
    if (!heard) { postMessage({ id, shut: true }); return; }
    open.delete(song); open.set(song, heard);
    const { l, r, notes, score } = await worked(id, take(heard, seed, { ban, favour }), [[0, "write"], [0.06, "play"]]), file = wav(l, r), lights = new Int32Array(3 * score.lights.length);
    score.lights.forEach((x, i) => lights.set(x, 3 * i));
    postMessage({ id, take: { seed, bpm: score.bpm, seconds: l.length / RATE, notes, lights, plot: score.plot, scenes: score.scenes.map(({ name, way, heat, f, n }) => ({ name, way, heat, from: f / l.length, to: (f + n) / l.length })) }, file }, [file, lights.buffer]);
  },
};

/** (That it is here at all: not every browser says so if a part of it could not be fetched.) */
postMessage({ here: true });
onmessage = async ({ data }) => {
  // An atom to be heard, whatever else is going on.
  if (data.does === "hear") { const h = open.get(data.song), a = h?.atoms[data.atom]; if (a) { const [l, r] = h.stems.cut(a.part, a.at, a.n), n = l.length; for (let i = 0; i < n; i++) { const g = Math.min(1, i / 60, (n - i) / 240) * 2; l[i] *= g; r[i] *= g; } postMessage({ atom: data.atom, l, r }, [l.buffer, r.buffer]); } return; }
  if (data.does === "hurry") { band?.over(null, "it was not waited for"); return; }
  if (data.does === "forget") { open.delete(data.song); return; }
  wanted = data.id;
  band?.over(null);
  if (data.does === "stop") return;
  try { await DOES[data.does](data); } catch (error) {
    if (error === GONE || data.id !== wanted) return;
    if (!(error instanceof Unfit)) console.error(error);
    postMessage({ id: data.id, wrong: error instanceof Unfit ? error.message : error instanceof RangeError && /alloc|memory|length/i.test(error.message) ? "There is not enough memory for this song here. A shorter one may do, or fewer open pages." : "Something in this song could not be worked with. It is our fault, not yours; another song, or another take, may go." });
  }
};
