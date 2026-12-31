// The page: it takes songs, hands them to whoever plays (show/worker.js), passes on what a hand does, and says what is going on.

import { LONGEST, RATE, Unfit, kindOf, readMp3 } from "../ears/file.js";
import { Picture } from "./picture.js";

const by = (id) => document.getElementById(id), body = document.body, picture = new Picture(by("skin"), by("line").querySelector("canvas"));
/** Songs that were given, and which of them is played; how it stands with it. */
const live = { songs: [], now: null, bars: [], total: 1, frames: null, facts: {}, heard: { heard: 0, time: 0, gaps: 0, lost: 0 }, ready: false, over: false, seed: 1, id: 0, cost: null, first: null, answers: [], ended: "" };
globalThis.live = live;
let player = null, context = null, out = null, gain = null;

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const note = (text, wrong = false) => { by("note").textContent = text; by("note").classList.toggle("wrong", wrong); };
const says = (text) => { if (text && by("says").textContent !== text) by("says").textContent = text; };
const tell = (m, more = []) => player.postMessage({ id: live.id, ...m }, more);

function worker() {
  if (player) return;
  player = new Worker(new URL("../show/worker.js", import.meta.url), { type: "module" });
  player.onmessage = ({ data }) => { if (data.id === live.id) heard(data); };
  player.onerror = (e) => { e.preventDefault(); player = null; live.now = null; body.dataset.state = "empty"; note("This browser cannot run the player. A newer Firefox, Chrome or Safari can.", true); };
}
/** Sound has to be asked for by a hand. If there can be none, it can still be played into a file. */
async function sound() {
  if (out) return;
  if (!globalThis.AudioWorkletNode) throw new Unfit("There is no sound here, for this page needs https or localhost for it. It can still be saved as a WAV.");
  context ??= new AudioContext({ sampleRate: RATE, latencyHint: "balanced" });
  context.onstatechange = shown;
  await context.audioWorklet.addModule(new URL("../show/worklet.js", import.meta.url));
  if (out) return;
  gain = new GainNode(context, { gain: 0.85 }); out = new AudioWorkletNode(context, "live-out", { numberOfInputs: 0, outputChannelCount: [2] });
  out.connect(gain).connect(context.destination);
  const { port1, port2 } = new MessageChannel();
  out.port.postMessage({ port: true }, [port1]); tell({ does: "sound" }, [port2]);
  out.port.onmessage = ({ data }) => {
    live.heard = data;
    if (data.top > 0.001 && data.heard > 0 && live.ready && live.first === null && live.given) { live.first = performance.now() - live.given; }
    if (data.over && !live.over && live.ready) { live.over = true; ended(); }
  };
}
const playing = () => context?.state === "running";
/** The frame that is heard. */
function frame() { const { heard, time, over } = live.heard; return playing() && !over ? Math.max(0, heard + Math.min(0.1, context.currentTime - time) * RATE - (context.outputLatency || context.baseLatency || 0) * RATE) : heard; }

// ---- Songs ----

async function given(files) {
  const all = [...files]; if (!all.length) return;
  note(""); worker();
  const starting = sound().then(() => context.resume()).catch((e) => note(e instanceof Unfit ? e.message : "There is no sound to be had here. It can still be saved as a WAV.", true));
  let first = null;
  for (const file of all) try { const kind = await kindOf(file), song = { file, kind, name: file.name.replace(/\.\w+$/, "") }; live.songs.push(song); first ??= song; } catch (e) { note(all.length > 1 ? `${file.name}: ${e.message}` : e.message, true); }
  listed();
  await starting;
  if (first && (!live.now || live.over || all.length === 1)) open(first);
}
async function open(song, seed = 1) {
  const id = ++live.id;
  Object.assign(live, { now: song, bars: [], frames: null, total: 1, facts: {}, ready: false, over: false, seed, first: null, given: performance.now(), answers: [], said: "" });
  live.heard = { ...live.heard, heard: 0, over: false }; body.dataset.state = "works"; by("name").textContent = song.name; by("says").textContent = "it looks at the song"; note(""); shown(); listed();
  try {
    if (song.kind === "wav") { tell({ does: "open", file: song.file, seed }); return; }
    tell({ does: "close" });
    const { data, cut } = await readMp3(song.file);
    if (id !== live.id) return;
    let read; try { read = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(data); } catch { throw new Unfit("That MP3 is damaged, or written in a way this browser cannot read."); }
    if (id !== live.id) return;
    const n = Math.min(read.length, LONGEST * RATE), side = (k) => { const x = new Float32Array(n); read.copyFromChannel(x, Math.min(k, read.numberOfChannels - 1)); return x; }, l = side(0), r = side(1);
    tell({ does: "open", l, r, seed, cut }, [l.buffer, r.buffer]);
  } catch (e) { if (id === live.id) wrong(e instanceof Unfit ? e.message : e instanceof RangeError ? "There is not enough memory for this song here. A shorter one may do." : "That song could not be read. Drop it again, or try another."); }
}
/** The song is no longer wanted: whatever is done with it stops, the net too. */
function away(text = "", bad = false) {
  release(); live.id++; tell({ does: "close" }); live.songs = live.songs.filter((s) => s !== live.now); live.now = null; live.ready = live.over = false; live.bars = []; live.facts = {}; by("save").disabled = false; body.dataset.state = "empty"; by("name").textContent = "amenable"; by("facts").textContent = ""; note(text, bad); listed();
}
const wrong = (text) => away(text, true);
function listed() {
  const list = by("songs"); list.hidden = live.songs.length < 2;
  list.replaceChildren(...live.songs.map((song) => { const li = document.createElement("li"), b = document.createElement("button"); b.textContent = song.name; if (song === live.now) b.setAttribute("aria-current", "true"); b.onclick = () => { context?.resume(); open(song); }; li.append(b); return li; }));
}
/** It is over: the next song, if there is one. */
function ended() { const next = live.songs[live.songs.indexOf(live.now) + 1]; if (next) open(next); else { says("that was it"); shown(); } }

// ---- What the player says ----

const STAGES = { reads: "it reads the song", listens: "it looks for the beat" };
function heard(m) {
  if (m.stage) says(STAGES[m.stage]);
  if (m.wrong) { wrong(m.wrong); return; }
  if (m.knows) { Object.assign(live.facts, m); facts(); }
  if (m.net) { live.facts.net = m.net === "works" ? m.part : null; facts(); if (m.net === "none") note("The voice cannot be told from the band here, so it plays the song as one piece."); }
  if (m.bars) { live.bars.length = Math.min(live.bars.length, m.from); live.bars.push(...m.bars); live.total = m.total; live.frames = m.frames; if (!m.from) facts(); }
  if (m.ready) { live.ready = true; body.dataset.state = "plays"; shown(); if (context && !playing()) context.resume(); }
  if (m.cost) live.cost = m.cost;
  if (m.answered) live.answers.push(m);
  if (m.saving !== undefined) note(`It plays to the end for the file: ${Math.round(100 * Math.min(1, m.saving))}%`);
  if (m.file) {
    const a = document.createElement("a"), blob = new Blob([m.file], { type: "audio/wav" }), url = URL.createObjectURL(blob);
    a.href = url; a.download = `${live.now?.name ?? "amenable"} (breakcore, live ${live.seed}).wav`; live.saved = { blob, name: a.download }; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); note(`Saved, ${clock((m.file.byteLength - 44) / 4 / RATE)} long.`); by("save").disabled = false;
  }
}
function facts() {
  const { bpm, key, knows, net, sings, meter, cut } = live.facts, b = live.bars[0];
  by("facts").textContent = [bpm && `${Math.round(bpm)} → ${Math.round(b?.tempo ?? bpm)} BPM${meter === 3 ? ", in three" : ""}`, key].filter(Boolean).join(", ");
  if (knows < 2) note("It has the beat, and begins. It is still learning the song.");
  else if (net !== undefined && net !== null && knows < 3) note(`It knows the song. It is learning to tell the voice from the band: ${Math.round(100 * net)}%`);
  else if (knows === 3) note(sings ? "It knows the voice by itself now." : "It knows the song. Nobody sings in it.");
  if (cut && knows < 2) note("It is a long one: the first eight minutes are played.");
}

// ---- Hands ----

const push = (what) => { if (!live.ready || !live.now) return; if (!playing()) context?.resume(); tell({ does: "push", what }); };
let holds = null;
/** Something is held, until it is let go. */
function hold(what) { if (holds || !live.ready) return; holds = what; document.querySelector(`[data-hold="${what}"]`).classList.add("on"); push(what); }
function release() { if (!holds) return; const what = holds; holds = null; document.querySelector(`[data-hold="${what}"]`).classList.remove("on"); push(what === "tear" ? "whole" : "breathed"); }
for (const b of document.querySelectorAll("[data-push]")) b.onclick = () => push(b.dataset.push);
for (const b of document.querySelectorAll("[data-hold]")) {
  b.onpointerdown = (e) => { if (e.button) return; b.setPointerCapture(e.pointerId); hold(b.dataset.hold); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = release; b.oncontextmenu = (e) => e.preventDefault();
  // (By the keyboard a button is held as long as its key is.)
  b.onkeydown = (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) hold(b.dataset.hold); } }; b.onkeyup = (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); release(); } };
  b.addEventListener("blur", release);
}
{ // On the skin: whoever stays tears, whoever pulls down lets it breathe, whoever throws drops it.
  const skin = by("skin"); let from = null;
  const end = (e) => { if (!from || e.pointerId !== from.id) return; clearTimeout(from.timer); const far = Math.hypot(e.clientX - from.x, e.clientY - from.y), fast = e.timeStamp - from.t < 320; if (!holds && e.type === "pointerup" && far > 45 && fast) push("drop"); from = null; skin.classList.remove("held"); release(); };
  skin.onpointerdown = (e) => { if (e.button || from || !live.ready) return; skin.setPointerCapture(e.pointerId); skin.classList.add("held"); from = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, timer: setTimeout(() => hold("tear"), 230) }; };
  skin.onpointermove = (e) => { if (!from || e.pointerId !== from.id || holds) return; if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 14) clearTimeout(from.timer); if (e.clientY - from.y > 40 && e.timeStamp - from.t > 320) hold("breathe"); };
  skin.onpointerup = skin.onpointercancel = end; skin.oncontextmenu = (e) => e.preventDefault();
}
const KEYS = { d: "drop", h: "heavier", s: "stranger", v: "sing", k: "hook" }, HOLDS = { t: "tear", b: "breathe" };
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || !live.now) return;
  const key = e.key.toLowerCase();
  if (KEYS[key] && !e.repeat) push(KEYS[key]); else if (HOLDS[key]) { if (!e.repeat) hold(HOLDS[key]); } else if (key === " " && !/^(BUTTON|LABEL)$/.test(e.target.tagName)) { e.preventDefault(); toggle(); }
});
addEventListener("keyup", (e) => { if (HOLDS[e.key.toLowerCase()] && holds) release(); });
addEventListener("blur", release);

// ---- The tape ----

async function toggle() {
  if (!live.ready) return;
  try { await sound(); } catch (e) { note(e.message, true); return; }
  if (live.over) { live.over = false; seek(0); await context.resume(); }
  else if (playing()) { gain.gain.setTargetAtTime(0, context.currentTime, 0.008); await new Promise((r) => setTimeout(r, 40)); await context.suspend(); }
  else await context.resume();
  if (playing()) gain.gain.setTargetAtTime(0.85, context.currentTime, 0.008);
  shown();
}
function seek(f) { live.over = false; live.heard = { ...live.heard, heard: f, time: context?.currentTime ?? 0, over: false }; live.said = ""; tell({ does: "seek", frame: Math.round(f) }); }
by("play").onclick = toggle;
by("seek").oninput = () => { const last = live.bars.at(-1), f = Number(by("seek").value) * live.long; if (!last) return; seek(Math.min(f, last.f)); };
by("seek").onkeydown = (e) => { const by_ = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -8, PageUp: 8 }[e.key]; if (!by_) return; e.preventDefault(); const i = Math.max(0, Math.min(live.bars.length - 1, barNow() + by_)); if (live.bars[i]) seek(live.bars[i].f); };
const barNow = () => { const f = frame(); let i = live.bars.findIndex((b) => b.f + b.n > f); if (i < 0) i = live.bars.length - 1; return i; };
by("branch").onclick = () => { const i = barNow(); if (i < 0 || !live.bars[i] || live.bars[i].rings) return; live.over = false; live.said = ""; tell({ does: "branch", bar: i, salt: Math.floor(performance.now()) }); says("from here on, otherwise"); context?.resume(); };
by("another").onclick = () => { if (!live.now) return; live.seed++; Object.assign(live, { bars: [], ready: false, over: false, said: "" }); live.heard = { ...live.heard, heard: 0, over: false }; tell({ does: "another", seed: live.seed }); says("another evening"); context?.resume(); };
by("away").onclick = () => away();
by("save").onclick = () => { if (!live.now) return; by("save").disabled = true; tell({ does: "save" }); };

by("file").onchange = (e) => { given(e.target.files); e.target.value = ""; };
let over = 0;
addEventListener("dragenter", (e) => { e.preventDefault(); over++; body.classList.add("over"); }); addEventListener("dragleave", () => { if (--over <= 0) { over = 0; body.classList.remove("over"); } });
addEventListener("dragover", (e) => e.preventDefault()); addEventListener("drop", (e) => { e.preventDefault(); over = 0; body.classList.remove("over"); given(e.dataTransfer.files); });

function shown() { by("play").textContent = playing() && live.ready && !live.over ? "Pause" : live.over ? "Again" : "Play"; by("play").disabled = !live.ready; for (const b of document.querySelectorAll("#hands button")) b.disabled = !live.ready || live.over; if (!live.over) by("save").disabled &&= true; }
let drawn = 0;
function draws(t) {
  requestAnimationFrame(draws);
  const f = frame(), { bars } = live;
  picture.draw({ bars, frame: f, seconds: live.facts.seconds ?? 1 });
  if (t - drawn < 90) return; drawn = t;
  live.long = picture.way({ bars, frame: f, total: live.total });
  const i = barNow(), b = bars[i];
  if (b && live.ready) { by("time").textContent = `${clock(f / RATE)} of ${live.frames === null ? "about " : ""}${clock((live.frames ?? live.total) / RATE)}`; if (document.activeElement !== by("seek") || playing()) by("seek").value = f / live.long; by("seek").setAttribute("aria-valuetext", `bar ${i + 1}, ${clock(f / RATE)}`); let k = i; while (k > 0 && !bars[k].says) k--; if (!live.over && bars[k]?.says && `${k} ${bars[k].f}` !== live.said) { live.said = `${k} ${bars[k].f}`; says(bars[k].says); } }
}
// Drums can be made before there is a song; so he who plays is called at once.
try { worker(); } catch { note("This browser cannot run the player. A newer one can.", true); }
requestAnimationFrame(draws); shown();
