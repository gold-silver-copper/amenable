// The page: a file in, a remix out. What is played is the very file that is saved.
import { RATE, Unfit, kindOf, readMp3 } from "../remix/file.js";
import { Picture } from "./draw.js";

const by = (id) => document.getElementById(id), sound = by("sound"), picture = new Picture(document.querySelector("canvas"));
const SAYS = { read: "Reading it", listen: "Finding the beat and the hook", remix: "Cutting it up" };

/** What there is: the track, the remix that can be heard, and what is worked on (`id`, 0 for nothing). */
const now = { id: 0, asked: 0, name: "", track: null, remix: null, cut: false };
globalThis.lantern = now;

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function say(text = "", wrong = false) { by("say").textContent = text; by("say").classList.toggle("wrong", wrong); }
function show(state) {
  document.body.dataset.state = state;
  for (const id of ["empty", "working", "ready"]) by(id).hidden = id !== state;
}

const worker = new Worker(new URL("../remix/worker.js", import.meta.url), { type: "module" });
const ask = (does, more = {}, hand = []) => worker.postMessage({ id: now.id = ++now.asked, does, ...more }, hand);
const DEAD = "This browser could not start the remixer. It takes a newer one.";
let dead = false;
worker.onerror = (e) => { e.preventDefault(); dead = true; failed(DEAD); };
worker.onmessage = ({ data }) => {
  if (data.id !== now.id) return;
  if (data.stage) return progress(data.stage, data.part);
  if (data.wrong) return failed(data.wrong);
  if (data.track) { now.track = { ...data.track, cut: data.track.cut ?? now.cut }; return remix(1); }
  if (data.remix) finished(data.remix, data.file);
};

function progress(stage, part) {
  if (now.remix) { by("again").textContent = `Cancel (${Math.round(100 * part)}%)`; return; }
  by("stage").textContent = SAYS[stage];
  // (Listening takes about a third of the time that remixing does.)
  by("part").value = { read: 0.1 * part, listen: 0.1 + 0.25 * part, remix: 0.35 + 0.65 * part }[stage];
}
function failed(why) {
  now.id = 0;
  if (now.remix) idle(); else show("empty");
  say(why, true);
}

/** Takes a file. Whatever was there before is let go, and whatever is under way ends. */
async function open(file) {
  if (!file) return;
  if (dead) return failed(DEAD);
  forget();
  say(); show("working");
  now.name = file.name.replace(/\.(mp3|wav|wave)$/i, "");
  document.querySelectorAll(".name").forEach((x) => { x.textContent = now.name; });
  progress("read", 0);
  by("cancel").focus();
  // (Until it is known what it is, the worker is only told to stop.)
  ask("nothing");
  const { id } = now;
  try {
    if (await kindOf(file) === "wav") { if (id === now.id) ask("open", { file }); return; }
    const { data, cut } = await readMp3(file);
    if (id !== now.id) return;
    const heard = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(data).catch(() => { throw new Unfit("This browser cannot decode that MP3. Export it again, or drop a WAV."); });
    if (id !== now.id) return;
    const sides = Array.from({ length: Math.min(2, heard.numberOfChannels) }, (_, c) => { const x = new Float32Array(heard.length); heard.copyFromChannel(x, c); return x; });
    now.cut = cut;
    ask("open", { l: sides[0], ...(sides[1] && { r: sides[1] }) }, sides.map((x) => x.buffer));
  } catch (error) {
    if (id !== now.id) return;
    if (!(error instanceof Unfit)) console.error(error);
    failed(error instanceof Unfit ? error.message : "That file could not be read. Drop it again, or try another.");
  }
}
function forget() {
  sound.pause(); sound.removeAttribute("src"); sound.load();
  if (now.remix) URL.revokeObjectURL(now.remix.url);
  Object.assign(now, { track: null, remix: null, cut: false });
}

function remix(take) {
  say();
  ask("take", { take });
  by("again").textContent = "Cancel"; by("before").disabled = true;
}
function idle() {
  by("again").textContent = "Remix again";
  const { take } = now.remix;
  by("before").hidden = take < 2; by("before").disabled = false; by("before").textContent = `Back to take ${take - 1}`;
}
function finished(made, file) {
  const first = !now.remix, played = !sound.paused, old = now.remix?.url, { track } = now;
  now.id = 0;
  now.remix = { ...made, url: URL.createObjectURL(new Blob([file], { type: "audio/wav" })) };
  sound.src = now.remix.url;
  if (old) URL.revokeObjectURL(old);
  Object.assign(by("save"), { href: now.remix.url, download: `${now.name} (breakcore ${made.take}).wav` });
  by("facts").textContent = `${Math.round(track.bpm)} to ${made.tempo} BPM, ${track.key}, take ${made.take}${track.cut ? ". Only the first eight minutes of it were used." : ""}`;
  show("ready"); idle();
  picture.show(made, track);
  tick();
  if (first) by("play").focus(); else if (played) play();
}

// ---- Playing ----

const play = () => sound.play().catch((error) => { if (error.name !== "AbortError") say("The sound could not be started. Press Play again.", true); });
const long = () => now.remix?.seconds ?? 1;
function tick() {
  if (!now.remix) return;
  const at = Math.min(1, sound.currentTime / long()), scene = now.remix.scenes.findLast((s) => at >= s.from)?.title ?? "", time = `${clock(sound.currentTime)} / ${clock(long())}`;
  picture.draw(at);
  if (by("scene").textContent !== scene) by("scene").textContent = scene;
  if (by("time").textContent !== time) { by("time").textContent = time; by("seek").setAttribute("aria-valuetext", `${time}, ${scene}`); }
  by("seek").value = at;
}
let turning = 0;
const turn = () => { tick(); turning = sound.paused ? 0 : requestAnimationFrame(turn); };
for (const what of ["play", "pause", "ended", "seeked"]) sound.addEventListener(what, () => { by("play").textContent = sound.paused || sound.ended ? "Play" : "Pause"; cancelAnimationFrame(turning); turn(); });
sound.addEventListener("error", () => { if (now.remix) say("This browser could not play the remix. It can still be downloaded.", true); });

by("play").addEventListener("click", () => (sound.paused ? play() : sound.pause()));
by("seek").addEventListener("input", (e) => { sound.currentTime = Math.min(long() - 0.05, e.target.value * long()); tick(); });
by("seek").addEventListener("keydown", (e) => {
  const by5 = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
  if (by5) { e.preventDefault(); sound.currentTime = Math.max(0, Math.min(long() - 0.05, sound.currentTime + by5)); tick(); }
});
by("again").addEventListener("click", () => { if (!now.id) return remix(now.remix.take + 1); ask("nothing"); now.id = 0; idle(); });
by("before").addEventListener("click", () => { if (!now.id) remix(now.remix.take - 1); });
by("cancel").addEventListener("click", () => { ask("nothing"); now.id = 0; forget(); show("empty"); });
document.addEventListener("keydown", (e) => { if (e.key === " " && now.remix && !/^(BUTTON|A)$/.test(e.target.tagName) && e.target.id !== "file") { e.preventDefault(); by("play").click(); } });

// ---- A file, from wherever ----

by("file").addEventListener("change", (e) => { open(e.target.files[0]); e.target.value = ""; });
let deep = 0;
const over = (by_) => { deep = Math.max(0, deep + by_); document.body.classList.toggle("over", deep > 0); };
document.addEventListener("dragenter", (e) => { e.preventDefault(); over(1); });
document.addEventListener("dragleave", () => over(-1));
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => { e.preventDefault(); over(-deep); open(e.dataTransfer.files[0]); });
