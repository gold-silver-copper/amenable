// Where the work is done, so that the page stays free. It is given a track and then asked for takes
// of it. Each request has a number; a newer one, or one that asks for nothing, ends whatever goes on.
import { RATE, Unfit, readWav } from "./file.js";
import { LEVEL, cleaned, listen } from "./listen.js";
import { render, wavOf, within } from "./render.js";
import { crc32 } from "../studio/zip.js";
import { CALLED } from "./tricks.js";
import { GRAIN } from "./parts.js";
import { told } from "./stems.js";
import { write } from "./write.js";

/** What is thrown where a request is no longer the last one. */
const GONE = Symbol("gone");
const door = new MessageChannel(), waiting = [];
door.port1.onmessage = () => waiting.shift()();
/** Lets whatever message has come be read. */
const breath = () => new Promise((done) => { waiting.push(done); door.port2.postMessage(0); });

let last = 0, track = null, heard = null;
/** What was taken apart of this track, for its next take (stems.js). Of a long one that is not kept if it was guessed at: it would be as large as the track again. */
let kept = new Map(), keep = true;
const KEPT = 300 * RATE;
/** How long the net may say nothing, in ms, before it is given up: far longer than it is over one piece. */
const SILENT = 90000;
/** Whoever takes it apart (band.js), and who is told what comes of it: nobody, once it is not waited for any more. */
let band = null, asked = null;
const dismissed = () => { band?.terminate(); band = null; };
/** Asks the net for the voice and the drums of a track; nothing if this browser cannot run it, or has not the memory: then they are guessed at (stems.js). */
function partsOf(id, { l, r }) {
  return new Promise((done) => {
    let patience;
    const wait = () => { clearTimeout(patience); patience = setTimeout(() => over(null, "it fell silent"), SILENT); };
    const over = (parts, why) => { asked.end(); dismissed(); if (why) console.warn(`The band was not taken apart by the net: ${why}`); done(parts); };
    asked = { id, wait, over, end() { clearTimeout(patience); asked = null; }, leave() { asked.end(); done(null); } };
    if (!band) {
      band = new Worker(new URL("./band.js", import.meta.url), { type: "module" });
      band.onmessage = ({ data }) => {
        // (It has stopped as it was told to, and nobody has asked it for anything since.)
        if (data.stopped && !asked) dismissed();
        if (data.id !== asked?.id || data.stopped) return;
        asked.wait();
        if (data.part !== undefined) postMessage({ id: data.id, stage: "apart", part: data.part }); else asked.over(data.wrong ? null : { vl: data.vl, vr: data.vr, dl: data.dl, dr: data.dr, grain: GRAIN }, data.wrong);
      };
      band.onerror = (e) => { e.preventDefault(); if (asked) asked.over(null, e.message || "it did not start"); else dismissed(); };
    }
    wait();
    const [a, b] = [l.slice(), r.slice()];
    band.postMessage({ id, l: a, r: b }, [a.buffer, b.buffer]);
  });
}
/** Whoever takes a track apart may leave it. He is told so and stops by himself: a browser may stand still if he is ended with all his threads at work. */
function leave() { if (!asked) return; asked.leave(); band.postMessage({ id: null }); }

/** Does some work a little at a time, tells how far it is, and gives it up once nobody waits for it. */
async function worked(id, stage, work) {
  for (let told = 0; ;) {
    const till = performance.now() + 25;
    let step;
    do { step = work.next(); if (step.done) return step.value; } while (performance.now() < till);
    if (performance.now() - told > 80) { told = performance.now(); postMessage({ id, stage, part: step.value }); }
    await breath();
    if (id !== last) throw GONE;
  }
}

/** The highest points of a sound in so many equal parts. */
function outline(l, r, parts) {
  const out = new Float32Array(parts), each = l.length / parts;
  for (let p = 0; p < parts; p++) for (let i = Math.floor(p * each); i < (p + 1) * each && i < l.length; i++) { const x = Math.max(Math.abs(l[i]), Math.abs(r[i])); if (x > out[p]) out[p] = x; }
  return out;
}

const NOTES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];

const DOES = {
  close() { track = heard = null; kept = new Map(); leave(); },
  async open({ id, file, l, r = l }) {
    DOES.close();
    let cut = false;
    if (file) ({ l, r, cut } = await readWav(file, (part) => { if (id !== last) throw GONE; postMessage({ id, stage: "read", part }); }));
    if (id !== last) throw GONE;
    const clean = await worked(id, "listen", within(cleaned({ l, r }), 0, 0.05)), known = await worked(id, "listen", within(listen(clean), 0.05, 0.9));
    const parts = await partsOf(id, clean);
    if (id !== last) throw GONE;
    keep = parts !== null || known.frames <= KEPT;
    // (Then it is remixed without knowing who sings.)
    if (keep) await worked(id, "listen", within(told(clean, known, kept, parts), 0.9, 1));
    [track, heard] = [clean, known];
    postMessage({ id, track: { seconds: heard.frames / RATE, bpm: heard.bpm * (heard.meter / 4), key: `${NOTES[heard.key.tonic]} ${heard.key.mode === "harmonic" ? "harmonic minor" : heard.key.mode}`, outline: outline(track.l, track.r, 1200).map((x) => x / (6 * LEVEL)), ...(file && { cut }) } });
  },
  async take({ id, take }) {
    const score = write(heard, take), { l, r } = await worked(id, "remix", render(score, heard, track, { kept })), file = wavOf(l, r), many = score.words.length;
    // For each word of the track, when it is heard and where on the track it is from, as parts of the whole.
    const words = new Float32Array(4 * many), whole = score.frames, own = heard.frames;
    score.words.forEach((w, i) => {
      const a = heard.at(heard.within(w.from)), long = w.kind === "flow" ? (w.n * w.pace * 60 * RATE) / heard.bpm : w.n * w.rate;
      words.set([w.f / whole, (w.f + w.n) / whole, a / own, Math.min(1, (a + long) / own)], 4 * i);
    });
    const shown = { crc: crc32(new Uint8Array(file)), take, called: score.called, tempo: score.tempo, seconds: whole / RATE, outline: outline(l, r, 1600), words, scenes: score.scenes.flatMap(({ title, heat, f, n, tricks = [null] }) => tricks.map((trick, i, { length }) => ({ title: trick ? CALLED[trick] : title, heat, from: (f + (n * i) / length) / whole, to: (f + (n * (i + 1)) / length) / whole }))) };
    if (!keep) kept = new Map();
    postMessage({ id, remix: shown, file }, [file]);
  },
};

onmessage = async ({ data }) => {
  last = data.id;
  // (Whoever is not waited for any more need not go on.)
  leave();
  try { await DOES[data.does]?.(data); } catch (error) {
    if (error === GONE || data.id !== last) return;
    if (!(error instanceof Unfit)) console.error(error);
    postMessage({ id: data.id, wrong: error instanceof Unfit ? error.message : error instanceof RangeError ? "There is not enough memory for this track here. A shorter one may do." : "Something went wrong with this track. Drop it again, or try another." });
  }
};
