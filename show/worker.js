// Whoever plays, on a thread of his own. He is given a song, begins to play it as soon as he has its beat, learns the rest of it between two bars, and answers whoever puts a hand
// on it. The sound goes straight to the sound card's thread (worklet.js): a page that is busy cannot hold it up.

import { RATE, Unfit, readWav } from "../ears/file.js";
import { Known, glance } from "../ears/glance.js";
import { GRAIN } from "../ears/parts.js";
import { singer } from "../ears/singer.js";
import { study } from "../ears/study.js";
import { warm } from "../stage/drums.js";
import { Concert } from "./concert.js";

/** Frames that are sent at once; seconds he is ahead of whoever listens; how many he has in hand before he does anything else; and before it is heard at all. */
const PIECE = 2400, AHEAD = 5, CALM = 2.5, READY = 0.35;
/** How long the net may say nothing, in ms, before it is given up. */
const SILENT = 90000;
/** What is thrown where a song is no longer wanted. */
const GONE = Symbol("gone");

let song = null, known = null, parts = null, concert = null, sound = null, band = null, id = 0, seed = 1;
/** The frame that is sent next, the last one that was heard, which show it is; and whether the page has been told that it can be heard. */
let sent = 0, heard = 0, show = 0, ready = false, told = 0, saves = false, quiet = true;
/** What is done when there is time: things to be learnt, one after another. */
let jobs = [], warming = warm();
const say = (m) => postMessage({ id, ...m });

// (A message to itself: others are read between two pieces.)
const door = new MessageChannel();
let turning = false;
const again = () => { if (!turning) { turning = true; door.port2.postMessage(0); } };
door.port1.onmessage = () => { turning = false; try { turn(); } catch (error) { fault(error); } };
const waiting = [], breath = () => new Promise((done) => { waiting.push(done); again(); });

function turn() {
  waiting.shift()?.();
  if (concert && sound) {
    const ahead = sent - heard;
    // Enough for now: time to save, to learn, and to make drums that may be needed.
    if (ahead < CALM * RATE || (ahead < AHEAD * RATE && !jobs.length && !saves)) { if (send()) { again(); return; } }
    if (saves) { const till = performance.now() + 12; while (!concert.over && performance.now() < till) concert.block(); tell(); if (concert.over) { saves = false; const file = concert.file(); postMessage({ id, file }, [file]); } else say({ saving: concert.head / concert.mind.s.total }); again(); return; }
    if (work()) { again(); return; }
    if (ahead < AHEAD * RATE && send()) again();
  } else if (!song && !waiting.length && warming && quiet) { if (warming.next().done) warming = null; again(); }
}
/** Learns a little. Whether there is more to do. */
function work() {
  const job = jobs[0];
  if (job) { const till = performance.now() + 10; let step; do step = job.work.next(); while (!step.done && performance.now() < till); if (step.done) { jobs.shift(); job.done(step.value); } return true; }
  if (warming) { if (warming.next().done) warming = null; return true; }
  return false;
}
/** Sends the next piece, and plays on if it is not there yet. */
function send() {
  if (concert.frames !== null && sent >= concert.frames) return false;
  const t = performance.now();
  let blocks = 0;
  while (concert.head < sent + PIECE && !concert.over) { concert.block(); blocks++; }
  if (blocks) { spent += performance.now() - t; made += blocks * 128; if (made >= 5 * RATE) { say({ cost: spent / (made / RATE) }); spent = made = 0; } }
  const n = Math.min(PIECE, concert.head - sent, (concert.frames ?? Infinity) - sent), { l, r } = concert.read(sent, n);
  sound.postMessage({ show, at: sent, l, r }, [l.buffer, r.buffer]);
  sent += n;
  if (concert.frames !== null && sent >= concert.frames) sound.postMessage({ show, end: concert.frames });
  tell();
  if (!ready && (sent - heard >= READY * RATE || concert.over)) { ready = true; say({ ready: true }); }
  return true;
}
let spent = 0, made = 0;
/** Tells the page which bars there are, those that are new. */
function tell() {
  if (told === concert.bars.length) return;
  say({ from: told, bars: concert.bars.slice(told).map(({ i, f, n, step, S, first, tempo, scene, heat, says, did, drawn, rings }) => ({ i, f, n, step, S, first, tempo, scene, heat, says, did, drawn, rings: !!rings })), total: concert.mind.s.total, frames: concert.frames });
  told = concert.bars.length;
}
/** From here on the tape is another one. */
function changed(at) { const i = concert.barAt(at); told = Math.max(0, Math.min(told, i)); sent = Math.min(sent, at); tell(); again(); }
/** Has whoever listens begin somewhere else. */
function begin(at) { show++; sent = heard = at; sound?.postMessage({ begin: at, show }); again(); }

function fault(error) {
  if (error === GONE) return;
  if (!(error instanceof Unfit)) console.error(error);
  concert = song = null; jobs = []; stopBand(); sound?.postMessage({ show, stop: true });
  say({ wrong: error instanceof Unfit ? error.message : error instanceof RangeError && /memory|allocat|length/i.test(error.message) ? "There is not enough memory for this song here. A shorter one may do." : "Something went wrong with this song. Drop it again, or try another." });
}
/** Work that is waited for: it tells how far it is, and is given up when another song comes. */
async function worked(own, stage, work) {
  for (; ;) {
    const till = performance.now() + 20; let step;
    do { step = work.next(); if (step.done) return step.value; } while (performance.now() < till);
    say({ stage, part: step.value }); await breath();
    if (own !== id) throw GONE;
  }
}

function stopBand() { clearTimeout(band?.patience); band?.terminate(); band = null; }
/** Has the net tell the voice from the band (ears/band.js). That takes minutes where there is no graphics chip, and the show goes on. */
function askNet() {
  const own = (band = new Worker(new URL("../ears/band.js", import.meta.url), { type: "module" })), over = (why) => { if (band !== own) return; stopBand(); console.warn(`The band was not taken apart by the net: ${why}`); say({ net: "none", why }); };
  const wait = () => { clearTimeout(own.patience); own.patience = setTimeout(() => over("it fell silent"), SILENT); };
  own.onmessage = ({ data }) => {
    if (band !== own) return;
    wait();
    if (data.part !== undefined) { say({ net: "works", part: data.part }); return; }
    if (data.wrong) { over(data.wrong); return; }
    stopBand();
    const all = { voice: { l: data.vl, r: data.vr }, drums: { l: data.dl, r: data.dr }, grain: GRAIN };
    jobs.push({ work: (function* () { return yield* singer(known, all); })(), done: (more) => { parts = all; known = Object.assign(new Known(known), more); concert.gets(all); concert.learns(known); say({ knows: 3, sings: more.sings, lines: more.lines.length }); } });
    again();
  };
  own.onerror = (e) => { e.preventDefault(); over(e.message || "it did not start"); };
  wait();
  const l = song.l.slice(), r = song.r.slice();
  own.postMessage({ l, r }, [l.buffer, r.buffer]);
}
const NOTES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
function outline() { const many = 600, out = new Float32Array(many), each = song.l.length / many; for (let p = 0; p < many; p++) for (let i = Math.floor(p * each), end = (p + 1) * each; i < end; i += 5) { const x = Math.max(Math.abs(song.l[i]), Math.abs(song.r[i])); if (x > out[p]) out[p] = x; } return out; }
function start() { concert = new Concert(song, known, { seed, marks: true }); if (parts) concert.gets(parts); told = 0; ready = false; saves = false; begin(0); }

const DOES = {
  sound(_, [port]) { sound = port; sound.onmessage = ({ data }) => { if (data.show !== show) return; heard = data.heard; concert?.heard(heard); again(); }; if (concert) begin(0); },
  close() { song = known = parts = concert = null; jobs = []; saves = false; stopBand(); sound?.postMessage({ show, stop: true }); again(); },
  async open({ file, l, r, seed: which = 1, cut = false }) {
    DOES.close(); seed = which; quiet = false;
    const own = id; let given = { l, r, cut };
    try {
      if (file) given = await readWav(file, (part) => { if (own !== id) throw GONE; say({ stage: "reads", part }); });
      if (own !== id) throw GONE;
      const seen = await worked(own, "listens", glance(given));
      song = { l: given.l, r: given.r }; known = seen;
      say({ knows: 1, bpm: known.bpm, meter: known.meter, seconds: known.frames / RATE, outline: outline(), cut: given.cut });
      start();
      jobs.push({ work: study(song, known), done: (more) => { known = Object.assign(new Known(known), more); concert.learns(known); say({ knows: 2, key: `${NOTES[known.key.tonic]} ${known.key.mode === "harmonic" ? "harmonic minor" : known.key.mode}`, hook: known.at(known.hook * known.meter) / known.frames }); askNet(); } });
      again();
    } finally { if (own === id) quiet = true; }
  },
  /** Another evening with the same song, of which all that was learnt is known from the start. */
  another({ seed: which }) { if (!song) return; seed = which; start(); },
  push({ what }) { if (!concert || concert.over && heard >= concert.frames - 3 * RATE) return; const t = performance.now(), at = concert.push(what, heard); if (at === null) return; changed(at); while (sent < at + 3 * PIECE && send()); say({ answered: what, after: (at - heard) / RATE, took: performance.now() - t }); },
  seek({ frame }) { if (concert) begin(Math.max(0, Math.min(frame, concert.head))); },
  branch({ bar, salt }) { if (!concert || !concert.bars[bar] || concert.bars[bar].rings) return; const at = concert.branch(bar, salt); told = Math.min(told, bar); begin(Math.min(at, concert.bars[bar].f)); tell(); },
  save() { if (concert) { saves = true; again(); } },
};
onmessage = async ({ data, ports }) => { if (data.id !== undefined) id = data.id; try { await DOES[data.does]?.(data, ports); } catch (error) { fault(error); } };
again();
