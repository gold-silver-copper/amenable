// The page: songs that wait their turn, the one whose map lies open, its takes, and a hand on the pieces.

import { KINDS } from "../listen/atoms.js";
import { RATE, Unfit, kindOf, readMp3 } from "../net/file.js";
import { Atlas, CALLED, sign } from "./map.js";

const by = (id) => document.getElementById(id), sound = by("sound"), songs = [], clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
/** What it says of each thing it does: what, and why that takes a while. */
const STAGES = {
  read: ["Reading the file", ""], decode: ["Reading the file", ""], apart: ["Telling the voice from the drums", "A small neural net listens to all of it, once for each song. This is the longest part."], guess: ["Telling the voice from the drums", "By a rule of thumb this time."],
  listen: ["Listening for the beat and the notes", ""], cut: ["Cutting it to pieces", "Each syllable, each stroke, each breath."], map: ["Laying out what is alike", ""], write: ["Putting the pieces in order", ""], play: ["Playing it through", "The next one goes faster: the song stays cut."],
};
/** What the scenes of a remix are called. */
const SCENES = { open: "it begins", lift: "winding up", hook: "the hook, whole", talk: "call and answer", tear: "torn up", tune: "a tune on one held note", half: "half as fast", breath: "a breath", sprint: "sprint", out: "it ends" };
/** The most takes that are kept of a song. */
const KEPT = 6;

let worker = null, job = null, number = 0, open = null, shown = null, wants = false, air = null, light = { next: 0, on: [], thread: [] };
const map = new Atlas(by("map"), (i, how) => chosen(i, how));

// ---- The work ----
function hired() {
  if (worker) return worker;
  worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  const gone = (why) => { clearTimeout(late); worker?.terminate(); worker = null; for (const s of songs) s.shut = true; if (job) failed(job.song, why); };
  const late = setTimeout(() => gone("A part of this page did not arrive. Load the page again."), 30000);
  let here = false;
  worker.onmessage = ({ data }) => { if (data.here) { here = true; clearTimeout(late); } else answer(data); };
  worker.onerror = (e) => { e.preventDefault(); gone(here ? "The part of this page that does the work has stopped, most likely for want of memory. Try it again, or a shorter song." : "A part of this page did not arrive. Load the page again."); };
  return worker;
}
/** Sends the next song that waits to be worked on, if nothing else is. */
function on() {
  if (job) return;
  const song = songs.find((s) => s === open && s.asked) ?? songs.find((s) => s.asked);
  if (song) start(song);
  paint();
}
async function start(song) {
  const id = ++number, seed = song.asked;
  job = { id, song, seed, stage: song.atoms ? "write" : "read", part: 0, hidden: false };
  song.asked = 0; song.wrong = ""; paint();
  if (song.atoms && !song.shut) { hired().postMessage({ id, does: "take", song: song.name, seed, ban: [...song.ban], favour: [...song.favour] }); return; }
  try {
    const how = await kindOf(song.file);
    if (job?.id !== id) return;
    if (how === "wav") hired().postMessage({ id, does: "open", song: song.name, file: song.file });
    else {
      job.stage = "decode"; paint();
      const { data } = await readMp3(song.file), sides = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(data).catch(() => { throw new Unfit("This browser cannot read that MP3. Export it as a WAV and drop that."); });
      if (job?.id !== id) return;
      const l = sides.getChannelData(0).slice(), r = sides.numberOfChannels > 1 ? sides.getChannelData(1).slice() : l.slice();
      hired().postMessage({ id, does: "open", song: song.name, l, r }, [l.buffer, r.buffer]);
    }
  } catch (error) { if (job?.id === id) failed(song, error instanceof Unfit ? error.message : "That file could not be read. Is it still where it was?"); }
}
function failed(song, why) { song.wrong = why; job = null; if (song === open || !open?.takes.length) { open = song; by("say").textContent = `${song.title}: ${why}`; } on(); paint(); }
function answer({ id, atom, l, r, stage, part, without, song: heard, take, file, wrong, shut }) {
  if (atom !== undefined) { heardAtom(l, r); return; }
  if (!job || id !== job.id) return;
  const { song } = job;
  if (stage) { Object.assign(job, { stage, part }); progress(); } else if (without) song.without = without; else if (wrong) failed(song, wrong);
  else if (shut) { song.shut = true; song.asked = job.seed; job = null; on(); } else if (heard) {
    // (Opened again, its pieces are the same ones, if it was told apart the same way; what was banned stays so.)
    if (song.facts && song.facts.guessed !== heard.guessed) { song.ban.clear(); song.favour.clear(); }
    song.shut = false; song.facts = heard; song.atoms = heard.atoms;
    if (song === open || !open?.takes.length) { open = song; map.shows(song.atoms, song); kinds(); }
    hired().postMessage({ id, does: "take", song: song.name, seed: job.seed, ban: [...song.ban], favour: [...song.favour] });
    paint();
  } else if (take) {
    const made = { ...take, url: URL.createObjectURL(new Blob([file], { type: "audio/wav" })) };
    song.takes.push(made); song.dirty = false;
    while (song.takes.length > KEPT) { const old = song.takes.find((x) => x !== shown); song.takes.splice(song.takes.indexOf(old), 1); URL.revokeObjectURL(old.url); }
    job = null;
    if (song === open || !shown) { const goes = wants || !sound.paused; pick(song, made); if (goes) sound.play().catch(() => {}); }
    on(); paint();
  }
}
/** Calls off what is being done; the song stays if there is anything of it. */
function cancel() {
  if (!job) return;
  const { song } = job;
  worker?.postMessage({ does: "stop", id: ++number }); job = null;
  if (!song.takes.length) drop(song); else { on(); paint(); }
}
function drop(song) {
  if (job?.song === song) { worker?.postMessage({ does: "stop", id: ++number }); job = null; }
  songs.splice(songs.indexOf(song), 1); worker?.postMessage({ does: "forget", song: song.name });
  if (song.takes.includes(shown)) { sound.pause(); sound.removeAttribute("src"); sound.load(); shown = null; }
  for (const t of song.takes) URL.revokeObjectURL(t.url);
  if (open === song) { open = null; const next = songs.find((s) => s.takes.length) ?? songs[0]; if (next) view(next); }
  on(); paint();
}
function add(files) {
  const all = [...files].filter((f) => f.size || files.length === 1);
  if (!all.length) return;
  by("say").textContent = "";
  for (const file of all) songs.push({ file, name: `${++number}/${file.name}`, title: file.name.replace(/\.[^.]+$/, ""), asked: 1, wrong: "", takes: [], atoms: null, facts: null, ban: new Set(), favour: new Set() });
  if (!open || (!open.takes.length && !job)) open = songs.at(-all.length);
  on(); paint();
}
/** Another remix of the song that is open. */
function again() {
  if (!open || job?.song === open) return;
  open.asked = Math.max(0, ...open.takes.map((t) => t.seed)) + 1; on();
}

// ---- What is heard ----
function view(song) {
  open = song; by("say").textContent = song.wrong ? `${song.title}: ${song.wrong}` : "";
  if (song.atoms) { map.shows(song.atoms, song); kinds(); }
  by("atom").hidden = true;
  if (song.takes.length) pick(song, song.takes.at(-1)); else paint();
}
function pick(song, take) {
  const playing = !sound.paused;
  open = song; shown = take; sound.src = take.url; light = { next: 0, on: [], thread: [] };
  by("scenes").replaceChildren(...take.scenes.map((s) => { const i = document.createElement("i"); i.style.flex = `${s.to - s.from} 1 0`; i.style.height = `${Math.round(18 + 82 * s.heat)}%`; return i; }));
  by("notes").textContent = take.notes;
  if (playing) sound.play().catch(() => {});
  paint(); follow();
}
function toggle() { if (!shown) return; wants = sound.paused; if (sound.paused) sound.play().catch(() => { by("say").textContent = "This browser would not play it. Press Play once more."; }); else sound.pause(); }
const seek = (to) => { if (shown && Number.isFinite(sound.duration)) { sound.currentTime = Math.min(sound.duration, Math.max(0, to)); follow(); } };
/** Which pieces sound at this moment, and where in the remix that is. */
function follow() {
  if (!shown) return;
  const at = sound.currentTime, f = at * RATE, { lights } = shown, many = lights.length / 3, part = at / shown.seconds;
  by("clock").textContent = `${clock(at)} / ${clock(shown.seconds)}`;
  if (document.activeElement !== by("seek") || !sound.paused) by("seek").value = Math.round(1000 * part);
  by("seek").setAttribute("aria-valuetext", `${clock(at)} of ${clock(shown.seconds)}`);
  const now = shown.scenes.findIndex((s) => part < s.to), scene = shown.scenes[now] ?? shown.scenes.at(-1);
  [...by("scenes").children].forEach((i, k) => { i.className = k === now ? "now" : k < now ? "past" : ""; });
  by("now").textContent = SCENES[scene.name] ?? scene.name;
  if (open?.takes.includes(shown)) {
    // (After a leap one looks from the beginning.)
    if (light.f > f + 100 || f - light.f > 2 * RATE) light = { next: 0, on: [], thread: [] };
    for (; light.next < many && lights[3 * light.next] <= f; light.next++) { const [a, n, id] = [0, 1, 2].map((k) => lights[3 * light.next + k]); if (a + Math.max(n, 5000) > f) light.on.push([a, n, id]); if (a > f - RATE) { if (light.thread.at(-1) !== id) light.thread.push(id); if (light.thread.length > 14) light.thread.shift(); } }
    light.f = f; light.on = light.on.filter(([a, n]) => a + Math.max(n, 5000) > f);
    map.burns(new Map(light.on.map(([a, , id]) => [id, Math.exp((a - f) / 9000)])), sound.paused ? [] : light.thread);
  }
}
let ticking = false;
function tick() { if (sound.paused) { ticking = false; follow(); return; } follow(); requestAnimationFrame(tick); }
sound.addEventListener("play", () => { if (!ticking) { ticking = true; tick(); } paint(); });
for (const what of ["pause", "seeked", "loadedmetadata"]) sound.addEventListener(what, () => { follow(); paint(); });
sound.addEventListener("ended", () => { const next = songs.slice(songs.indexOf(open) + 1).find((s) => s.takes.length); if (next) { view(next); sound.play().catch(() => {}); } else { wants = false; paint(); } });
sound.addEventListener("error", () => { if (shown && sound.getAttribute("src")) by("say").textContent = "This browser cannot play what was made. It can still be saved."; });

function heardAtom(l, r) {
  air ??= new AudioContext({ sampleRate: RATE });
  air.resume();
  const b = air.createBuffer(2, l.length, RATE), s = air.createBufferSource();
  b.copyToChannel(l, 0); b.copyToChannel(r, 1); s.buffer = b; s.connect(air.destination); s.start();
}
const NOTES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
function chosen(i, how) {
  const song = open, box = by("atom");
  box.hidden = i < 0;
  if (i < 0 || !song?.atoms) return;
  // (It stands where the piece is not.)
  box.classList.toggle("low", map.place(i)[1] < map.h / 2);
  const { kind, midi, long, bar } = song.atoms, note = Number.isNaN(midi[i]) ? "" : ` on ${NOTES[((Math.round(midi[i]) % 12) + 12) % 12]}${Math.floor(Math.round(midi[i]) / 12) - 1}`, name = CALLED[kind[i]];
  by("about").textContent = `${name[0].toUpperCase()}${name.slice(1)}${note}, ${long[i].toFixed(2)} s, from bar ${bar[i]}${song.ban.has(i) ? ". Banned" : song.favour.has(i) ? ". A favourite" : ""}`;
  by("ban").setAttribute("aria-pressed", song.ban.has(i)); by("favour").setAttribute("aria-pressed", song.favour.has(i));
  if (how === "hear") { if (song.shut) by("about").textContent += ". The song was put away: make another remix, and it can be heard again"; else { air ??= new AudioContext({ sampleRate: RATE }); air.resume(); hired().postMessage({ does: "hear", song: song.name, atom: i }); } }
}
/** Bans or favours the chosen piece, or lets it be again. The next remix obeys. */
function judge(which) {
  const i = map.chosen, song = open;
  if (i < 0 || !song?.atoms) return;
  // (It stands where the piece is not.)
  box.classList.toggle("low", map.place(i)[1] < map.h / 2);
  const mine = song[which], other = song[which === "ban" ? "favour" : "ban"];
  if (!mine.delete(i)) { mine.add(i); other.delete(i); }
  song.dirty = true; map.draw(true); chosen(i, "look"); paint();
}
/** The kinds there are in this song; one that is pressed stands out. */
function kinds() {
  const { kind, part } = open.atoms, many = KINDS.map((_, k) => kind.reduce((n, x) => n + (x === k), 0));
  by("kinds").replaceChildren(...many.flatMap((n, k) => {
    if (!n) return [];
    const li = document.createElement("li"), b = document.createElement("button"), c = document.createElement("canvas"), small = document.createElement("small");
    c.width = c.height = 36; c.style.width = c.style.height = "18px"; const x = c.getContext("2d"); x.fillStyle = ["#d9331a", "#171a1c", "#2a55c9"][part[kind.indexOf(k)]]; sign(x, k, 18, 18, 11, 1.3); x.fill();
    small.textContent = n; b.append(c, CALLED[k], small); b.setAttribute("aria-pressed", "false");
    b.onclick = () => { map.only = map.only === k ? -1 : k; for (const o of by("kinds").querySelectorAll("button")) o.setAttribute("aria-pressed", o === b && map.only === k); map.draw(true); };
    li.append(b); return [li];
  }));
}

// ---- What is seen ----
function progress() {
  const { stage, part, song } = job, [what, why] = STAGES[stage] ?? STAGES.listen;
  if (by("stage").textContent !== what) { by("stage").textContent = what; by("hint").textContent = song === open || !open ? why : song.title; }
  by("part").textContent = `${Math.round(100 * part)}%`;
  by("hurry").hidden = stage !== "apart";
  if (song.takes.length) by("again").textContent = `Cancel, at ${Math.round(100 * part)}%`;
}
function paint() {
  const state = !songs.length ? "empty" : open?.takes.length ? "ready" : job ? "working" : "stuck", mine = job && (job.song === open || !open);
  document.body.dataset.state = state;
  document.body.toggleAttribute("data-busy", !!job && !(open?.takes.length));
  by("title").textContent = open?.title ?? "Splice"; document.title = open ? `${open.title} – Splice` : "Splice";
  const f = open?.facts;
  by("facts").textContent = f ? `${clock(f.seconds)}, ${f.key}, ${Math.round(f.bpm)} BPM${f.meter === 3 ? " in three" : ""}, ${f.atoms.count} pieces${shown && open.takes.includes(shown) ? `. Now ${shown.bpm} BPM` : ""}${f.guessed ? ". Voice and drums were told apart by a rule of thumb" : ""}` : "";
  by("adds").textContent = songs.length ? "Add songs" : "Choose songs";
  by("invite").hidden = songs.length > 0 && !(state === "stuck" && !open?.atoms);
  by("work").hidden = !job || !!open?.takes.length;
  by("cancel").textContent = "Cancel";
  by("deck").hidden = by("told").hidden = !(open?.takes.length && shown);
  by("kinds").hidden = !open?.atoms;
  by("map").tabIndex = open?.atoms ? 0 : -1;
  by("play").textContent = sound.paused ? "Play" : "Pause";
  by("again").textContent = mine ? "Cancel" : open?.dirty ? "Remix with my choices" : "Another remix";
  if (shown) { by("save").href = shown.url; by("save").download = `${(open?.title ?? "remix").replace(/[\\/:*?"<>|]/g, "_")} (splice ${shown.seed}).wav`; }
  by("takes").replaceChildren(...(open?.takes ?? []).map((t) => { const b = document.createElement("button"); b.textContent = t.seed; b.title = `${t.bpm} BPM, ${t.plot}`; b.setAttribute("aria-label", `Remix ${t.seed}, ${t.bpm} BPM`); b.setAttribute("aria-pressed", t === shown); b.onclick = () => pick(open, t); return b; }));
  by("takes").hidden = !(open?.takes.length > 1);
  by("songs").hidden = songs.length < 2;
  by("songs").replaceChildren(...songs.map((s) => {
    const li = document.createElement("li"), b = document.createElement("button"), off = document.createElement("button"), how = document.createElement("small");
    li.className = `${s === open ? "here" : ""} ${s.wrong ? "wrong" : ""}`; how.textContent = s.wrong ? "did not work" : job?.song === s ? "being made" : s.asked ? "waits" : `${s.takes.length} made`; b.className = "pick"; b.append(s.title, how); b.setAttribute("aria-current", s === open); b.onclick = () => view(s);
    off.className = "off"; off.textContent = "×"; off.setAttribute("aria-label", `Take ${s.title} off the list`); off.onclick = () => drop(s);
    li.append(b, off); return li;
  }));
  if (job) progress();
}

// ---- The hands ----
by("file").addEventListener("change", (e) => { add(e.target.files); e.target.value = ""; });
by("play").onclick = toggle; by("cancel").onclick = cancel; by("again").onclick = () => (job?.song === open ? cancel() : again());
by("hurry").onclick = () => worker?.postMessage({ does: "hurry" });
by("seek").addEventListener("input", (e) => seek((e.target.value / 1000) * (shown?.seconds ?? 0)));
by("hear").onclick = () => chosen(map.chosen, "hear"); by("ban").onclick = () => judge("ban"); by("favour").onclick = () => judge("favour"); by("close").onclick = () => { map.choose(-1); by("map").focus(); };
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const at = e.target, taken = at.matches?.("button, a, summary, input");
  if (e.key === " " && !taken) { e.preventDefault(); toggle(); }
  else if (e.key === "Escape" && !by("atom").hidden) map.choose(-1);
  else if (e.key === "Escape" && job) cancel();
  else if (e.key === "n" && open?.takes.length) again();
  else if (e.key === "b") judge("ban"); else if (e.key === "f") judge("favour");
  else if (e.key === "ArrowLeft" && !at.matches?.("input")) seek(sound.currentTime - 5); else if (e.key === "ArrowRight" && !at.matches?.("input")) seek(sound.currentTime + 5);
});
/** The files of what was dropped, also those in folders, in the order of their names. */
async function filesOf(given) {
  const entries = [...given.items ?? []].map((x) => x.webkitGetAsEntry?.()).filter(Boolean), out = [];
  if (!entries.some((x) => x.isDirectory)) return [...given.files];
  const into = async (x) => { if (x.isFile) out.push(await new Promise((done, no) => x.file(done, no))); else { const reader = x.createReader(); for (let some; (some = await new Promise((done, no) => reader.readEntries(done, no))).length;) for (const y of some) await into(y); } };
  for (const x of entries) await into(x);
  return out.filter((f) => /\.(mp3|wav|wave)$/i.test(f.name)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}
addEventListener("dragover", (e) => { e.preventDefault(); document.body.classList.add("over"); });
addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("over"); });
addEventListener("drop", async (e) => { e.preventDefault(); document.body.classList.remove("over"); const files = await filesOf(e.dataTransfer); if (files.length) add(files); else by("say").textContent = "There was no MP3 or WAV in what you dropped."; });

/** The signs and their names, while there is no song. */
{ const c = by("legend").getContext("2d"), inks = ["#d9331a", "#d9331a", "#171a1c", "#171a1c", "#171a1c", "#2a55c9", "#2a55c9"], all = [0, 1, 3, 4, 5, 9, 12]; all.forEach((k, i) => { c.fillStyle = inks[i]; sign(c, k, 34 + i * 92, 40, 20, 1.5); c.fill(); }); }
/** For the test of this page. */
globalThis.splice = { get songs() { return songs; }, get shown() { return shown; }, get job() { return job; }, map, light: () => light };
paint();
