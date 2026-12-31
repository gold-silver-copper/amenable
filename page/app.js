// The page: songs come in, a band is asked to learn each and to play it, and whoever listens may say who plays what.
import { SEATS } from "../band/cast.js";
import { RATE, Unfit, kindOf, readMp3, readWav } from "../ear/file.js";
import { GRAIN } from "../ear/parts.js";
import { Score } from "./score.js";
import { Sound, wavOf } from "./sound.js";

const $ = (id) => document.getElementById(id), sound = new Sound(), score = new Score($("score"));
/** Songs: `{ file, name, seed, cast, mute, worker, ready, remix }`. A worker keeps what it has heard; only so many are kept. */
const songs = [], KEPT = 2;
/** How long the net may be silent before nobody waits for it any more (ms). */
const PATIENCE = 90000;
let now = null, ids = 0, wants = false;

const minutes = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function says(words, { wrong = false, waits = false } = {}) { $("says").textContent = words; $("says").classList.toggle("wrong", wrong); document.body.classList.toggle("waits", waits); }
function buttons() {
  const r = now?.remix, some = !!r?.shown;
  $("play").disabled = !some; $("play").textContent = sound.on ? "pause" : "play"; $("seek").disabled = !some;
  $("next").disabled = !now?.ready; $("save").disabled = !r?.whole; $("stop").hidden = !now?.busy; $("skip").hidden = !now?.net;
}

// ---- A song comes in ----

async function decoded(file) {
  const kind = await kindOf(file);
  if (kind === "wav") return readWav(file, (x) => says(`Reading ${Math.round(100 * x)}%`, { waits: true }));
  const { data, cut } = await readMp3(file);
  let buffer;
  try { buffer = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(data); } catch { throw new Unfit("This browser cannot read that MP3. Export it once more, or as a WAV, and drop that."); }
  const l = buffer.getChannelData(0);
  return { l, r: buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : l, cut };
}
/** The singer and the drums by the net, or null if it cannot be had, says nothing for too long, or nobody wants to wait. */
function apart(song, { l, r }) {
  return new Promise((done) => {
    let late = 0, worker = null;
    const end = (parts) => { clearTimeout(late); worker?.terminate(); song.net = null; done(parts); }, wait = () => { clearTimeout(late); late = setTimeout(() => end(null), PATIENCE); };
    song.net = () => end(null); buttons(); wait();
    try {
      worker = new Worker(new URL("../ear/apart.js", import.meta.url), { type: "module" });
      worker.onerror = () => end(null);
      worker.onmessage = ({ data }) => {
        if (data.wrong) { console.info(`The net does not run here: ${data.wrong}`); end(null); return; }
        if (data.vl) { const side = (x) => { const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) y[i] = x[i] * GRAIN; return y; }; end({ voice: { l: side(data.vl), r: side(data.vr) }, drums: { l: side(data.dl), r: side(data.dr) } }); return; }
        wait(); if (now === song) says(`Taking the singer and the drums out of it: ${Math.round(100 * data.part)}%`, { waits: true });
      };
      worker.postMessage({ l, r });
    } catch { end(null); }
  });
}
/** Has a song learnt, unless it is already, and then played. */
async function learn(song) {
  const turn = (song.turn = (song.turn ?? 0) + 1), still = () => song.turn === turn;
  song.busy = true; song.ready = false; buttons();
  try {
    if (now === song) says("Opening it", { waits: true });
    const track = await decoded(song.file);
    if (!still()) return;
    if (track.cut) song.note = "It is long: the first eight minutes are used. ";
    const parts = await apart(song, track);
    if (!still()) return;
    song.guess = !parts;
    if (now === song) says(parts ? "The band listens" : "The band listens, and guesses who sings", { waits: true });
    const worker = (song.worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" })), one = new Set();
    worker.onerror = (e) => { e.preventDefault?.(); fails(song, "The band could not play in this browser. Try a newer one."); };
    worker.onmessage = ({ data }) => { if (song.worker === worker) hears(song, data); };
    // (A song with one side only is sent once.)
    const { l, r } = track, give = [];
    for (const x of [l, r, ...(parts ? [parts.voice.l, parts.voice.r, parts.drums.l, parts.drums.r] : [])]) if (!one.has(x.buffer)) { one.add(x.buffer); give.push(x.buffer); }
    worker.postMessage({ song: { l, r }, parts }, give);
    for (const old of songs.filter((s) => s !== song && s !== now && s.worker).slice(0, -KEPT + 1)) { old.worker.terminate(); old.worker = null; old.ready = false; old.remix = null; }
  } catch (error) { if (still()) fails(song, error instanceof Unfit ? error.message : `That song could not be opened: ${error?.message ?? error}`); }
}
function fails(song, words) { song.busy = false; song.wrong = words; song.worker?.terminate(); song.worker = null; song.ready = false; if (now === song) says(words, { wrong: true }); buttons(); }
/** What a worker says of its song. */
function hears(song, data) {
  if (data.wrong) { fails(song, /no sound/i.test(data.wrong) ? data.wrong : `Something went wrong while they played: ${data.wrong}`); return; }
  if (data.heard) { song.ready = true; song.heard = data.heard; ask(song); return; }
  if (data.tell) { if (now === song && song.busy) says(`${song.note ?? ""}${data.tell[0].toUpperCase()}${data.tell.slice(1)}: ${Math.round(100 * data.part)}%`, { waits: true }); return; }
  if (data.id !== song.id) return;
  if (data.begun) { song.coming = { id: data.id, shown: data.begun, seats: data.seats, notes: data.notes, title: data.title, chunks: [], start: song.from }; return; }
  if (data.chunk !== undefined) {
    const k = data.chunk / RATE, r = song.coming ?? song.remix;
    if (!r) return;
    r.chunks[k] = [data.l, data.r];
    if (!song.coming) { if (now === song) sound.put(k, data.l, data.r); return; }
    // (What was there plays on until there is enough of what comes.)
    const from = Math.floor(song.coming.start), last = Math.ceil(r.shown.seconds);
    if (r.chunks[from] && (r.chunks[from + 3] || from + 4 >= last)) { song.remix = r; song.coming = null; if (now === song) shows(song, true); }
    return;
  }
  if (data.done) {
    song.busy = false; const r = song.remix;
    if (r) { r.whole = { l: data.l, r: data.r }; if (now === song) { sound.long = r.long = data.l.length / RATE; $("seek").max = r.long; says(`${song.note ?? ""}${song.guess ? "The net that finds the singer did not run, so who sings was guessed. " : ""}Swap a player, or ask for another band.`); } }
    buttons();
  }
}
/** Asks for a remix as the song stands now, from a second on. */
function ask(song, from = 0) {
  if (!song.ready) return;
  song.id = ++ids; song.busy = true; song.coming = null; song.from = from; song.wrong = null;
  song.worker.postMessage({ id: song.id, seed: song.seed, cast: song.cast, mute: [...song.mute], start: from });
  buttons();
}

// ---- What is on the page ----

function shows(song, going = false) {
  const r = song.remix, at = going ? (r.start ? Math.max(r.start, Math.min(sound.where(), r.shown.seconds - 1)) : 0) : 0, on = sound.on || wants;
  document.body.classList.remove("empty"); $("door").hidden = true; $("sheet").hidden = !r;
  if (!r) { sound.on = false; sound.fresh(0); score.show(null); buttons(); return; }
  sound.on = false; sound.fresh(r.long ?? r.shown.seconds); r.chunks.forEach((c, k) => sound.put(k, ...c));
  $("seek").max = sound.long; score.show(r.shown); $("notes").textContent = r.notes.join("\n"); $("band").textContent = `take ${song.seed}, by ${r.title}`;
  roster(song); map(r.shown);
  sound.seek(at); if (on) { sound.play(); wants = false; }
  buttons();
}
function map({ scenes, seconds }) {
  const box = $("map"); box.textContent = "";
  for (const s of scenes) { const i = document.createElement("i"); i.className = s.kind; i.style.flex = `${(s.to - s.from) / seconds} 1 0`; box.append(i); }
  const rest = document.createElement("i"); rest.className = "e"; rest.style.flex = `${Math.max(0, seconds - (scenes.at(-1)?.to ?? 0)) / seconds} 1 0`; box.append(rest);
}
function roster(song) {
  const { shown, seats } = song.remix, list = $("roster"), held = document.activeElement?.dataset?.seat, kind = document.activeElement?.tagName;
  list.textContent = "";
  for (const lane of shown.lanes) {
    const li = document.createElement("li"), says = document.createElement("span"), off = document.createElement("button"), muted = song.mute.has(lane.seat);
    li.className = `${lane.own ? "own" : ""} ${muted ? "muted" : ""}`; li.dataset.lane = lane.seat; says.textContent = lane.says; li.append(says);
    if (!lane.own) {
      const pick = document.createElement("select"); pick.dataset.seat = lane.seat; pick.setAttribute("aria-label", `who plays ${lane.says}`);
      for (const name of SEATS[lane.seat].could) pick.append(new Option(name, name, false, name === seats[lane.seat]));
      pick.onchange = () => { song.cast = { ...song.cast, [lane.seat]: pick.value }; change(song, `Now ${pick.value} for ${lane.says}`); };
      li.append(pick);
    } else li.append(document.createElement("i"));
    off.type = "button"; off.textContent = "M"; off.title = "mute"; off.dataset.seat = lane.seat; off.setAttribute("aria-label", `mute ${lane.says}`); off.setAttribute("aria-pressed", String(muted));
    off.onclick = () => { if (song.mute.has(lane.seat)) song.mute.delete(lane.seat); else song.mute.add(lane.seat); off.setAttribute("aria-pressed", String(song.mute.has(lane.seat))); change(song, song.mute.has(lane.seat) ? `Without ${lane.says}` : `With ${lane.says}`); };
    li.append(off); list.append(li);
    if (held === lane.seat) (kind === "SELECT" ? li.querySelector("select") : off)?.focus();
  }
}
/** The same remix with somebody else in it: it goes on where one is. */
function change(song, words) { says(`${words}: they play it again`, { waits: true }); ask(song, Math.max(0, Math.floor(sound.where()))); }
function tabs() {
  const list = $("songs"); list.textContent = "";
  for (const song of songs) { const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.textContent = song.name; b.title = song.name; b.setAttribute("aria-current", String(song === now)); b.onclick = () => choose(song, true); li.append(b); list.append(li); }
}
function choose(song, play) {
  if (song === now) return;
  if (now?.busy) halt(now);
  sound.pause(); now = song; wants = play; tabs(); shows(song);
  if (song.wrong) says(song.wrong, { wrong: true });
  else if (!song.ready) learn(song);
  else if (!song.remix?.whole) ask(song);
  else says("Swap a player, or ask for another band.");
}
/** Nobody waits for it any more. */
function halt(song) {
  song.turn = (song.turn ?? 0) + 1; song.id = ++ids; song.busy = false; song.coming = null; song.net?.();
  if (song.ready) song.worker.postMessage({ stop: true }); else { song.worker?.terminate(); song.worker = null; }
}
function take(files) {
  sound.wake();
  const added = [...files].map((file) => ({ file, name: file.name.replace(/\.\w+$/, ""), seed: 1, cast: {}, mute: new Set() }));
  if (!added.length) return;
  songs.push(...added); tabs(); choose(added[0], true);
}

// ---- Hands ----

$("file").onchange = (e) => { take(e.target.files); e.target.value = ""; };
addEventListener("dragover", (e) => { e.preventDefault(); document.body.classList.add("over"); });
addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("over"); });
addEventListener("drop", (e) => { e.preventDefault(); document.body.classList.remove("over"); take(e.dataTransfer.files); });
const toggle = () => { if ($("play").disabled) return; if (sound.on) sound.pause(); else sound.play(); buttons(); };
const another = () => { if (!now?.ready) return; now.seed++; now.cast = {}; now.mute = new Set(); wants = true; says("Another band comes in", { waits: true }); ask(now); };
$("play").onclick = toggle; $("next").onclick = another; $("skip").onclick = () => now?.net?.();
$("stop").onclick = () => { const song = now; if (!song) return; halt(song); wants = false; says(song.remix ? "Stopped. What there is of it can be played." : "Stopped. Choose the song again to go on.", {}); if (!song.ready) { songs.splice(songs.indexOf(song), 1); now = null; tabs(); if (!songs.length) { $("door").hidden = false; document.body.classList.add("empty"); } } buttons(); };
$("seek").oninput = (e) => { sound.seek(Number(e.target.value)); };
$("save").onclick = () => { const w = now?.remix?.whole; if (!w) return; const a = document.createElement("a"), url = URL.createObjectURL(wavOf(w.l, w.r)); a.href = url; a.download = `${now.name}, by ear, take ${now.seed}.wav`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); says("Saved as a WAV."); };
sound.onend = () => { buttons(); const i = songs.indexOf(now); if (songs[i + 1]) choose(songs[i + 1], true); };
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || /^(SELECT|INPUT|SUMMARY)$/.test(e.target.tagName)) return;
  if (e.key === " " && e.target.tagName !== "BUTTON") { e.preventDefault(); toggle(); }
  if (e.key === "n") another();
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") sound.seek(sound.where() + (e.key === "ArrowRight" ? 5 : -5));
  if (e.key === "Escape" && now?.busy) $("stop").click();
});

let rows = [], sized = "";
function draws() {
  requestAnimationFrame(draws);
  const r = now?.remix;
  if (!r?.shown || $("sheet").hidden) return;
  const at = sound.where(), size = `${innerWidth} ${$("roster").childElementCount} ${now.id}`;
  if (size !== sized) { sized = size; const top = $("roster").getBoundingClientRect().top; rows = [...$("roster").children].map((li) => { const b = li.getBoundingClientRect(); return [b.top - top, b.height]; }); }
  score.draw(at, rows, now.mute);
  if (document.activeElement !== $("seek") || sound.on) $("seek").value = at;
  $("clock").textContent = sound.on && sound.waits ? "waiting" : `${minutes(at)} / ${minutes(sound.long)}`;
  const s = r.shown.scenes.findLastIndex((x) => x.from <= at + 1e-3), scene = r.shown.scenes[s];
  if (scene && $("name").textContent !== scene.name) $("name").textContent = scene.name;
  r.shown.lanes.forEach((lane, i) => { const on = !now.mute.has(lane.seat) && sounds(lane, at); $("roster").children[i]?.classList.toggle("sounds", on); });
}
/** Whether somebody plays just now. */
function sounds({ notes, most }, at) { let a = 0, z = notes.length; while (a < z) { const m = (a + z) >> 1; if (notes[m][0] <= at) a = m + 1; else z = m; } for (let i = a - 1; i >= 0 && notes[i][0] >= at - most - 0.1; i--) if (notes[i][1] > at) return true; return false; }
requestAnimationFrame(draws);
setInterval(() => { if ($("play").textContent !== (sound.on ? "pause" : "play")) buttons(); }, 200);
