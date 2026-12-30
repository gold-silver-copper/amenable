// The page: files in, remixes out. What is played is the very file that is saved. One song is shown and
// can be heard; others are worked on behind it.
import { RATE, Unfit, kindOf, readMp3 } from "../remix/file.js";
import { Picture } from "./draw.js";
import { Queue } from "./queue.js";

const by = (id) => document.getElementById(id), sound = by("sound"), picture = new Picture(document.querySelector("canvas"));
const SAYS = { read: "Reading it", listen: "Finding the beat and the hook", remix: "Cutting it up" };
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const write = (at, text) => { if (at.textContent !== text) at.textContent = text; };
function say(text = "", wrong = false) { write(by("say"), text); by("say").classList.toggle("wrong", wrong); }

/** The song that is shown. (There is one as soon as one is done.) */
let shown = null;

// ---- The worker, and who is worked on ----

const worker = new Worker(new URL("../remix/worker.js", import.meta.url), { type: "module" });
const DEAD = "This browser could not start the remixer. It takes a newer one.";
let dead = false;
/** What the worker is given: a WAV as it is, for it reads that itself, and an MP3 as the browser decodes it. */
async function read(file) {
  if (await kindOf(file) === "wav") return { file };
  const { data, cut } = await readMp3(file);
  const heard = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(data).catch(() => { throw new Unfit("This browser cannot decode that MP3. Export it again, or drop a WAV."); });
  const [l, r] = Array.from({ length: Math.min(2, heard.numberOfChannels) }, (_, c) => { const x = new Float32Array(heard.length); heard.copyFromChannel(x, c); return x; });
  return { l, ...(r && { r }), cut, hand: r ? [l.buffer, r.buffer] : [l.buffer] };
}
const queue = new Queue({ post: (message, hand = []) => worker.postMessage(message, hand), read, tell(what, song, more) {
  if (what === "made") made(song, more);
  if (what === "wrong") say(queue.songs.length ? `${song.name}: ${more}` : more, true);
  view();
} });
worker.onmessage = ({ data }) => queue.hear(data);
worker.onerror = (e) => { e.preventDefault(); dead = true; for (const song of [...queue.songs]) if (!song.remix) queue.remove(song); say(DEAD, true); view(); };
globalThis.lantern = { queue, get shown() { return shown; } };

function open(files) {
  if (!files.length) return;
  if (dead) return say(DEAD, true);
  say();
  const first = !queue.songs.length;
  for (const file of files) queue.add(file);
  view();
  if (first) by("cancel").focus();
}

/** A remix is done: of the song that is shown it takes the place of the last, and any other waits to be asked for. */
function made(song, { remix, file }) {
  const old = song.remix?.url, played = song === shown && !sound.paused;
  song.remix = { ...remix, url: URL.createObjectURL(new Blob([file], { type: "audio/wav" })) };
  if (!shown) { present(song); by("play").focus(); } else if (song === shown) { present(song); if (played) play(); } else if (!by("say").classList.contains("wrong")) say(`${song.name} is ready.`);
  if (old) URL.revokeObjectURL(old);
}
/** Puts a song before whoever is there. */
function present(song) {
  const { remix, track, name } = shown = song;
  sound.src = remix.url;
  Object.assign(by("save"), { href: remix.url, download: `${name} (breakcore ${remix.take}).wav` });
  by("facts").textContent = `${Math.round(track.bpm)} to ${remix.tempo} BPM, ${track.key}, take ${remix.take}${track.cut ? ". Only the first eight minutes of it were used." : ""}`;
  view();
  picture.show(remix, track);
  tick();
}
function remove(song) {
  const was = queue.songs.indexOf(song);
  if (song === shown) { shown = null; sound.pause(); sound.removeAttribute("src"); sound.load(); }
  queue.remove(song);
  if (song.remix) URL.revokeObjectURL(song.remix.url);
  const next = shown ? null : queue.songs.slice(was).find((s) => s.remix) ?? queue.songs.find((s) => s.remix);
  if (next) present(next);
  view();
}

// ---- What is seen ----

const rows = new Map();
/** The row of a song: press it to hear it, or take it off the list. */
function rowOf(song) {
  if (rows.has(song)) return rows.get(song);
  const row = document.createElement("li"), pick = document.createElement("button"), name = document.createElement("span"), how = document.createElement("small"), off = document.createElement("button");
  pick.type = off.type = "button"; pick.className = "pick"; off.className = "off";
  name.textContent = song.name; off.textContent = "×"; off.setAttribute("aria-label", `Remove ${song.name}`);
  pick.append(name, how); row.append(pick, off);
  pick.addEventListener("click", () => { if (!song.remix) return; say(); if (song !== shown) present(song); play(); });
  off.addEventListener("click", () => { remove(song); (by("songs").querySelector(".pick:enabled") ?? by("file")).focus(); });
  rows.set(song, { row, pick, how });
  return rows.get(song);
}
const percent = ({ stage, part }) => Math.round(100 * { read: 0.1 * part, listen: 0.1 + 0.25 * part, remix: 0.35 + 0.65 * part }[stage]);
function view() {
  const { songs, job } = queue, state = shown ? "ready" : songs.length ? "working" : "empty", song = shown ?? job?.song ?? songs[0];
  document.body.dataset.state = state;
  for (const id of ["empty", "working", "ready"]) by(id).hidden = id !== state;
  if (song) for (const x of document.querySelectorAll(".name")) write(x, song.name);
  if (state === "working" && song.stage) { write(by("stage"), SAYS[song.stage]); by("part").value = percent(song) / 100; }
  if (state === "ready") {
    const { take } = shown.remix, { wants, stage } = shown;
    write(by("again"), !wants ? "Remix again" : stage ? `Cancel (${percent(shown)}%)` : "Cancel (waiting)");
    by("before").hidden = take < 2; by("before").disabled = !!wants; write(by("before"), `Back to take ${take - 1}`);
  }
  // Others there are, in the order they came.
  by("songs").hidden = songs.length < 2;
  for (const [song, { row }] of rows) if (!songs.includes(song)) { row.remove(); rows.delete(song); }
  songs.forEach((song, i) => {
    const { row, pick, how } = rowOf(song);
    if (by("songs").children[i] !== row) by("songs").insertBefore(row, by("songs").children[i] ?? null);
    pick.disabled = !song.remix;
    if (song === shown) pick.setAttribute("aria-current", "true"); else pick.removeAttribute("aria-current");
    write(how, song.stage ? `${SAYS[song.stage]}, ${percent(song)}%` : song.wants ? "Waiting" : song === shown ? "Here now" : "Ready to play");
    row.style.setProperty("--done", song.stage ? percent(song) / 100 : 0);
  });
}

// ---- Playing ----

const play = () => sound.play().catch((error) => { if (error.name !== "AbortError") say("The sound could not be started. Press Play again.", true); });
const long = () => shown?.remix.seconds ?? 1;
function tick() {
  if (!shown) return;
  const at = Math.min(1, sound.currentTime / long()), scene = shown.remix.scenes.findLast((s) => at >= s.from)?.title ?? "", time = `${clock(sound.currentTime)} / ${clock(long())}`;
  picture.draw(at);
  write(by("scene"), scene);
  if (by("time").textContent !== time) { by("time").textContent = time; by("seek").setAttribute("aria-valuetext", `${time}, ${scene}`); }
  by("seek").value = at;
}
let turning = 0;
const turn = () => { tick(); turning = sound.paused ? 0 : requestAnimationFrame(turn); };
for (const what of ["play", "pause", "ended", "seeked"]) sound.addEventListener(what, () => { by("play").textContent = sound.paused || sound.ended ? "Play" : "Pause"; cancelAnimationFrame(turning); turn(); });
sound.addEventListener("error", () => { if (shown && sound.hasAttribute("src")) say("This browser could not play the remix. It can still be downloaded.", true); });
sound.addEventListener("play", () => { shown.heard = true; });
// (When one is over the next that has not been heard begins, if it is done.)
sound.addEventListener("ended", () => { const next = queue.songs.slice(queue.songs.indexOf(shown) + 1).find((s) => s.remix && !s.heard); if (next) { say(); present(next); play(); } });

by("play").addEventListener("click", () => (sound.paused ? play() : sound.pause()));
by("seek").addEventListener("input", (e) => { sound.currentTime = Math.min(long() - 0.05, e.target.value * long()); tick(); });
by("seek").addEventListener("keydown", (e) => {
  const by5 = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
  if (by5) { e.preventDefault(); sound.currentTime = Math.max(0, Math.min(long() - 0.05, sound.currentTime + by5)); tick(); }
});
by("again").addEventListener("click", () => { say(); if (shown.wants) queue.stop(shown); else { queue.want(shown, shown.remix.take + 1); view(); } });
by("before").addEventListener("click", () => { if (!shown.wants) { queue.want(shown, shown.remix.take - 1); view(); } });
by("cancel").addEventListener("click", () => { const song = queue.job?.song ?? queue.songs[0]; if (song) remove(song); });
document.addEventListener("keydown", (e) => { if (e.key === " " && shown && !/^(BUTTON|A)$/.test(e.target.tagName) && e.target.id !== "file") { e.preventDefault(); by("play").click(); } });

// ---- Files, from wherever ----

by("file").addEventListener("change", (e) => { open([...e.target.files]); e.target.value = ""; });
let deep = 0;
const over = (by_) => { deep = Math.max(0, deep + by_); document.body.classList.toggle("over", deep > 0); };
document.addEventListener("dragenter", (e) => { e.preventDefault(); over(1); });
document.addEventListener("dragleave", () => over(-1));
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => { e.preventDefault(); over(-deep); open([...e.dataTransfer.files]); });
