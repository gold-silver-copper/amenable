// The page: files in, remixes out. What is played is the very file that is saved. One song is shown and
// can be heard; others are worked on behind it. More than one make a record: it has a sleeve and an order, and is
// heard from its beginning to its end.
import { RATE, Unfit, kindOf, readMp3 } from "../remix/file.js";
import { sleeve } from "./cover.js";
import { Picture, small } from "./draw.js";
import { chosen, dropped, ordered, tagsOf, titleOf } from "./files.js";
import { Queue } from "./queue.js";
import { keep } from "./store.js";
import { MOST, plain, zipOf } from "./zip.js";

const by = (id) => document.getElementById(id), sound = by("sound"), picture = new Picture(document.querySelector("canvas"));
const SAYS = { read: "Reading it", listen: "Finding the beat and the hook", apart: "Taking the band apart", remix: "Cutting it up" };
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const write = (at, text) => { if (at.textContent !== text) at.textContent = text; };
function say(text = "", wrong = false) { write(by("say"), text); by("say").classList.toggle("wrong", wrong); }

/** The song that is shown. (There is one as soon as one is done.) */
let shown = null;
/** The song somebody waits for: it is heard as soon as it is done. */
let awaited = null;
/** The record: what it is called, and its picture; how many drops are being looked through, and how often all of it was cleared. */
const record = { title: null, art: null, looking: 0, cleared: 0 };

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
  if (what === "wrong") {
    const waited = awaited === song, next = waited && sound.paused && after(song);
    if (waited) awaited = null;
    if (next) setTimeout(ask, 0, next);
    say(queue.songs.length > 1 ? `${song.name}: ${more}` : more, true);
    if (queue.songs.length === 1 && !song.remix) queue.songs = [];
  }
  view();
} });
worker.onmessage = ({ data }) => queue.hear(data);
worker.onerror = (e) => { e.preventDefault(); dead = true; for (const song of [...queue.songs]) if (!song.remix) queue.remove(song); say(DEAD, true); view(); };
globalThis.amenable = { queue, get shown() { return shown; } };

/** Takes songs, as `chosen` and `dropped` find them, in the order of the record they are of. */
async function open(finding) {
  if (dead) return say(DEAD, true);
  const { cleared } = record;
  record.looking++;
  if (!queue.songs.length) say();
  view();
  let found = [];
  try { found = await finding; for (const song of found) song.tags = await tagsOf(song.file); } catch (error) { console.error(error); found = found.filter((s) => s.tags); }
  record.looking--;
  // (It was called off before it was begun.)
  if (cleared !== record.cleared) return view();
  if (!found.length) { say("There is no MP3 and no WAV in there.", true); return view(); }
  const first = !queue.songs.length, songs = ordered(found);
  say();
  if (first) Object.assign(record, { title: titleOf(songs), art: null });
  const art = songs.find((s) => s.tags.art)?.tags.art;
  if (art && !record.art) createImageBitmap(art).then((picture) => { record.art = picture; view(true); }).catch(() => {});
  for (const { file, tags: { title, artist } } of songs) queue.add(file, { ...(title && { name: title }), artist });
  view(true);
  if (first) by("cancel").focus();
}

/** A remix is done: of the song that is shown it takes the place of the last, and any other waits to be asked for. */
async function made(song, { remix, file }) {
  song.keeping = true;
  const { blob, free } = await keep(file, "audio/wav");
  song.keeping = false;
  // (While it was put away somebody may have taken the song off the list.)
  if (!queue.songs.includes(song)) return free();
  const old = song.remix, played = song === shown && !sound.paused, waited = awaited === song;
  song.remix = { ...remix, blob, url: URL.createObjectURL(blob), free };
  if (waited || !shown) { present(song); if (waited) play(); else by("play").focus(); } else if (song === shown) { present(song); if (played) play(); } else if (!by("say").classList.contains("wrong")) say(queue.songs.some((s) => s.wants) ? `${song.name} is ready.` : "All of it is ready.");
  if (old) letGo(old);
  view(true);
}
/** (An archive may still be reading it.) */
function letGo({ url, free }) { URL.revokeObjectURL(url); setTimeout(free, 60000); }
/** Puts a song before whoever is there. */
function present(song) {
  const { remix, track, name } = shown = queue.near = song;
  if (awaited === song) awaited = null;
  sound.src = remix.url;
  Object.assign(by("save"), { href: remix.url, download: `${plain(name)} (amenable ${remix.take}, ${plain(remix.called)}).wav` });
  by("facts").textContent = `${song.artist ? `${song.artist}. ` : ""}${Math.round(track.bpm)} to ${remix.tempo} BPM, ${track.key}, take ${remix.take}: ${remix.called}${track.cut ? ". Only the first eight minutes of it were used." : ""}`;
  view();
  picture.show(remix, track);
  tick();
}
function remove(song) {
  const was = queue.songs.indexOf(song);
  if (awaited === song) awaited = null;
  if (song === shown) { shown = queue.near = null; sound.pause(); sound.removeAttribute("src"); sound.load(); }
  queue.remove(song);
  if (song.remix) letGo(song.remix);
  const next = shown ? null : queue.songs.slice(was).find((s) => s.remix) ?? queue.songs.find((s) => s.remix);
  if (next) present(next);
  view(true);
}
function clear() { for (const song of queue.songs) song.wants = 0; for (const song of [...queue.songs]) { if (song !== shown) remove(song); } if (shown) remove(shown); Object.assign(record, { title: null, art: null, cleared: record.cleared + 1 }); say(); view(); }
/** Hears a song, now or as soon as it is done. */
function ask(song) {
  if (song.remix) { say(); if (song !== shown) present(song); return play(); }
  if (song.wrong) return;
  awaited = song;
  queue.hurry(song);
  say(`${song.name} is next, and begins as soon as it is ready.`);
  view();
}
/** The one after a song that is there, or that will be. */
const after = (song, step = 1) => { for (let i = queue.songs.indexOf(song) + step; queue.songs[i]; i += step) if (!queue.songs[i].wrong) return queue.songs[i]; return null; };

// ---- What is seen ----

const rows = new Map();
/** The row of a song: press it to hear it, or take it off the list. */
function rowOf(song) {
  if (rows.has(song)) return rows.get(song);
  const make = (what, className) => Object.assign(document.createElement(what), { className });
  const row = make("li", ""), pick = make("button", "pick"), n = make("span", "n"), name = make("span", "song"), how = make("small", ""), wave = make("canvas", ""), off = make("button", "off");
  pick.type = off.type = "button"; name.textContent = song.name; off.textContent = "×"; off.setAttribute("aria-label", `Remove ${song.name}`); wave.width = wave.height = 0;
  pick.append(n, name, how, wave); row.append(pick, off);
  pick.addEventListener("click", () => ask(song));
  off.addEventListener("click", () => { const { nextElementSibling: next } = row; remove(song); (next?.querySelector(".off") ?? by("songs").querySelector(".pick") ?? by("file")).focus(); });
  rows.set(song, { row, pick, n, how, wave });
  return rows.get(song);
}
const percent = ({ stage, part }) => Math.round(100 * { read: 0.05 * part, listen: 0.05 + 0.05 * part, apart: 0.1 + 0.6 * part, remix: 0.7 + 0.3 * part }[stage]);
/** `all`: the sleeve too, which is drawn anew only when there is something new on it. */
function view(all = false) {
  const { songs, job } = queue, busy = record.looking > 0 || songs.some((s) => s.wants || s.keeping), state = shown ? "ready" : busy ? "working" : "empty", song = shown ?? job?.song ?? songs.find((s) => s.wants || s.keeping);
  document.body.dataset.state = state;
  for (const id of ["empty", "working", "ready"]) by(id).hidden = id !== state;
  for (const x of document.querySelectorAll(".name")) write(x, song?.name ?? "");
  if (state === "working") { write(by("stage"), song?.stage ? SAYS[song.stage] : song?.keeping ? SAYS.remix : "Looking what there is"); by("part").value = song?.stage ? percent(song) / 100 : song?.keeping ? 1 : 0; }
  if (state === "ready") {
    const { take } = shown.remix, { wants, stage } = shown;
    write(by("again"), !wants ? "Remix again" : stage ? `Cancel (${percent(shown)}%)` : "Cancel (waiting)");
    by("before").hidden = take < 2; by("before").disabled = !!wants; write(by("before"), `Back to take ${take - 1}`);
  }
  // The record, in its order.
  const done = songs.filter((s) => s.remix), good = songs.filter((s) => !s.wrong);
  by("album").hidden = songs.length < 2;
  for (const [song, { row }] of rows) if (!songs.includes(song)) { row.remove(); rows.delete(song); }
  if (songs.length < 2) return;
  write(by("title"), record.title ?? "Your record");
  write(by("count"), `${done.length} of ${good.length} ready${done.length ? `, ${clock(done.reduce((s, x) => s + x.remix.seconds, 0))} so far` : ""}`.replace(done.length === good.length ? " so far" : "\0", ""));
  by("through").disabled = !good.length; by("zip").disabled = !done.length;
  write(by("zip"), done.length === good.length ? "Download all" : done.length ? `Download the ${done.length} that ${done.length === 1 ? "is" : "are"} ready` : "Download all");
  if (all) sleeve(by("cover"), { title: record.title ?? "Your record", art: record.art, outlines: done.map((s) => s.remix.outline), done: done.length / Math.max(1, good.length) });
  songs.forEach((song, i) => {
    const { row, pick, n, how, wave } = rowOf(song);
    if (by("songs").children[i] !== row) by("songs").insertBefore(row, by("songs").children[i] ?? null);
    write(n, String(i + 1)); row.classList.toggle("wrong", !!song.wrong); pick.disabled = !!song.wrong;
    if (song === shown) pick.setAttribute("aria-current", "true"); else pick.removeAttribute("aria-current");
    write(how, song.wrong ?? (song.stage && !song.remix ? `${SAYS[song.stage]}, ${percent(song)}%` : song.remix ? clock(song.remix.seconds) : song === awaited || song.soon ? "Next" : song.keeping ? "Nearly there" : song.wants ? "Waiting" : "Left out"));
    if (song.remix && wave.shows !== song.remix) { wave.shows = song.remix; small(wave, song.remix); }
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
// (One that is taken away while it plays stops, and says no more than that it is gone.)
for (const what of ["play", "pause", "ended", "seeked", "emptied"]) sound.addEventListener(what, () => { by("play").textContent = sound.paused || sound.ended ? "Play" : "Pause"; cancelAnimationFrame(turning); turn(); });
sound.addEventListener("error", () => { if (shown && sound.hasAttribute("src")) say("This browser could not play the remix. It can still be downloaded.", true); });
// (A record goes on to its next song; if that is not done yet, as soon as it is.)
sound.addEventListener("ended", () => { const next = after(shown); if (next) ask(next); });
/** The keys that are on a keyboard or a pair of headphones. */
if (navigator.mediaSession) {
  const go = (step) => () => { const next = after(shown, step); if (next) ask(next); };
  for (const [what, does] of [["play", () => play()], ["pause", () => sound.pause()], ["nexttrack", go(1)], ["previoustrack", go(-1)]]) navigator.mediaSession.setActionHandler(what, does);
  sound.addEventListener("play", () => { navigator.mediaSession.metadata = new MediaMetadata({ title: shown.name, artist: shown.artist ?? "", album: record.title ?? "" }); });
}

by("through").addEventListener("click", () => { const first = queue.songs.find((s) => !s.wrong); if (!first) return; if (first === shown) { sound.currentTime = 0; play(); } else ask(first); });
by("clear").addEventListener("click", () => { if (confirm("Take all songs off the page? Remixes that were not downloaded are gone.")) { clear(); by("file").focus(); } });
by("zip").addEventListener("click", () => {
  const done = queue.songs.map((song, i) => ({ song, n: i + 1 })).filter(({ song }) => song.remix), wide = Math.max(2, String(queue.songs.length).length);
  if (done.reduce((n, { song }) => n + song.remix.blob.size + 400, 0) > MOST) return say("That is more than one archive can hold. Download the songs one at a time.", true);
  const url = URL.createObjectURL(zipOf(done.map(({ song: { name, remix }, n }) => ({ name: `${String(n).padStart(wide, "0")} ${plain(name)}.wav`, blob: remix.blob, crc: remix.crc }))));
  Object.assign(document.createElement("a"), { href: url, download: `${plain(record.title ?? "Your record")} (amenable).zip` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 600000);
});
by("play").addEventListener("click", () => (sound.paused ? play() : sound.pause()));
by("seek").addEventListener("input", (e) => { sound.currentTime = Math.min(long() - 0.05, e.target.value * long()); tick(); });
by("seek").addEventListener("keydown", (e) => {
  const by5 = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
  if (by5) { e.preventDefault(); sound.currentTime = Math.max(0, Math.min(long() - 0.05, sound.currentTime + by5)); tick(); }
});
by("again").addEventListener("click", () => { say(); if (shown.wants) queue.stop(shown); else { queue.want(shown, shown.remix.take + 1); view(); } });
by("before").addEventListener("click", () => { if (!shown.wants) { queue.want(shown, shown.remix.take - 1); view(); } });
by("cancel").addEventListener("click", clear);
document.addEventListener("keydown", (e) => { if (e.key === " " && shown && !/^(BUTTON|A)$/.test(e.target.tagName) && e.target.type !== "file") { e.preventDefault(); by("play").click(); } });

// ---- Files, from wherever ----

for (const id of ["file", "folder"]) by(id).addEventListener("change", (e) => { open(chosen(e.target.files)); e.target.value = ""; });
// (A telephone has no folders to give.)
if (!("webkitdirectory" in by("folder"))) { by("folder").remove(); document.querySelector('label[for="folder"]').remove(); }
let deep = 0;
const over = (by_) => { deep = Math.max(0, deep + by_); document.body.classList.toggle("over", deep > 0); };
document.addEventListener("dragenter", (e) => { e.preventDefault(); over(1); });
document.addEventListener("dragleave", () => over(-1));
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => { e.preventDefault(); over(-deep); open(dropped(e.dataTransfer)); });
