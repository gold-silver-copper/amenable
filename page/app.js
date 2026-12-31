// The page: a song comes in, litters go by, some of them are kept, and one is grown.
import { RATE, Unfit, kindOf, readMp3, readWav } from "../song/file.js";
import { Ring } from "./ring.js";
import { cuts, family, shape } from "./draw.js";

const by = (id) => document.getElementById(id), show = (id, on) => { by(id).hidden = !on; }, say = (text = "") => { by("say").textContent = text; };
const MANY = 4, KEPT = "breed.taste", PARTS = { drums: "drums", cuts: "how it is cut", bass: "bass", voice: "voice", band: "band", tape: "tape", form: "form" };
/** Its picture is all that is kept of one that is no longer heard; its sound for the last so many. */
const SOUNDS = 12;
const songs = [], ring = new Ring(), sound = by("sound");
let song = null, worker = null, net = null, all = new Map(), litters = [], litter = [], heard = null, tracks = [], track = null, job = null, fresh = true, opening = 0, taste = "";
try { taste = localStorage.getItem(KEPT) ?? ""; } catch { /* (Where nothing may be kept, nothing is.) */ }

// ---- Reading ----
async function decoded(data) { const c = new OfflineAudioContext(2, 1, RATE), b = await c.decodeAudioData(data); return { l: b.getChannelData(0), r: b.numberOfChannels > 1 ? b.getChannelData(1) : b.getChannelData(0) }; }
async function read(file, tell) {
  if (await kindOf(file) === "wav") return readWav(file, tell);
  const { data, cut } = await readMp3(file);
  try { return { ...(await decoded(data)), cut }; } catch { throw new Unfit("This browser cannot read that MP3. Export it as a WAV and drop that."); }
}
function stage(text, part) { by("stage").textContent = text; if (part !== undefined) by("part").value = part; }
function state(name) { document.body.dataset.state = name; show("empty", name === "empty"); show("working", name === "working"); show("breeding", name === "ready"); show("track", name === "ready" && !!track); show("family", name === "ready" && litters.length > 0); }

function given(files) {
  const some = [...files].filter((f) => f.size || files.length === 1); if (!some.length) return say("There is no song in that. Drop an MP3 or a WAV.");
  const fresh = some.map((file) => ({ file, name: file.name.replace(/\.[^.]+$/, "") })); songs.push(...fresh); listed(); open(fresh[0]);
}
function listed() {
  const list = by("songs"); list.hidden = !songs.length;
  list.replaceChildren(...songs.map((s) => { const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.textContent = s.name; if (s === song) b.setAttribute("aria-current", "true"); b.addEventListener("click", () => open(s)); li.append(b); return li; }));
}
function closed() { worker?.terminate(); net?.terminate(); worker = net = null; ring.clear(); sound.pause(); for (const t of tracks) URL.revokeObjectURL(t.url); all = new Map(); litters = []; litter = []; heard = null; tracks = []; track = null; fresh = true; job = null; }
async function open(next) {
  const mine = ++opening; closed(); song = next; listed(); say(); state("working"); stage(`Reading ${next.name}`, 0); by("facts").textContent = "";
  try {
    const x = await read(next.file, (p) => { if (mine === opening) by("part").value = p; });
    if (mine !== opening) return;
    if (x.l.length < 0.8 * RATE) throw new Unfit("That is too short to be cut up: it has to last a second at least.");
    let top = 0; for (let i = 0; i < x.l.length; i += 7) top = Math.max(top, Math.abs(x.l[i]), Math.abs(x.r[i]));
    if (top < 1e-4) throw new Unfit("There is nothing to be heard in that song.");
    song.cut = x.cut;
    const [l, r] = [x.l.slice(), x.r.slice()];
    asked({ does: "open", l, r, taste, seed: 1 + Math.floor(Math.random() * 1e6) }, [l.buffer, r.buffer]);
    parted(x, mine);
  } catch (error) { if (mine !== opening) return; songs.splice(songs.indexOf(next), 1); song = null; listed(); state("empty"); say(error instanceof Unfit ? error.message : `That song could not be read: ${error?.message ?? error}`); }
}
/** Has the net tell voice and drums from the band, beside everything else. Until it has, they are guessed at; if it never does, they stay so. */
function parted({ l, r }, mine) {
  const no = (why) => { if (mine !== opening) return; net?.terminate(); net = null; console.info(`Not taken apart by the net: ${why}`); netSays("The voice is guessed at: the net that tells it from the band does not run here."); };
  try { net = new Worker(new URL("../song/band.js", import.meta.url), { type: "module" }); } catch (error) { return no(error.message); }
  net.onerror = (e) => { e.preventDefault?.(); no(e.message ?? "it did not begin"); };
  net.onmessage = ({ data }) => {
    if (mine !== opening) return;
    if (data.wrong) return no(data.wrong);
    if (data.vl) { net.terminate(); net = null; worker?.postMessage({ does: "parts", ...data }, [data.vl.buffer, data.vr.buffer, data.dl.buffer, data.dr.buffer]); return; }
    netSays(`Telling the voice from the band: ${Math.round(100 * data.part)}%. Until then it is guessed at.`);
  };
  const [a, b] = [Float32Array.from(l), Float32Array.from(r)]; net.postMessage({ l: a, r: b }, [a.buffer, b.buffer]);
}
let facts = ""; function netSays(text) { song.net = text; by("facts").textContent = [facts, text].filter(Boolean).join(" "); }

// ---- The workshop ----
function asked(what, move = []) {
  if (!worker) { worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" }); worker.onmessage = ({ data }) => told(data); worker.onerror = (e) => { say(`Something broke: ${e.message ?? "the workshop did not open"}. Open the song again.`); job = null; buttons(); }; }
  job = what.does; worker.postMessage(what, move); buttons();
}
function told(m) {
  if (m.at === "hearing" || m.at === "breeding") { stage(m.say, m.part); return; }
  if (m.heard) { const h = m.heard; facts = `${song.name}: ${h.bpm.toFixed(h.bpm % 1 < 0.05 ? 0 : 1)} BPM${h.meter === 3 ? ", a waltz" : ""}, ${h.key}, its hook at ${clock(h.hook)}.${song.cut ? " Its first eight minutes." : ""}`; netSays(song.net ?? ""); return; }
  if (m.at) { by("doing").textContent = m.say; by("done").value = m.part; if (document.body.dataset.state === "working") stage(m.say, m.part); return; }
  if (m.pup) return born(m.pup, m.part);
  if (m.born) { by("doing").textContent = m.outs.length ? `${m.outs.length} thrown out unheard${m.outs.some(Boolean) ? `: one ${[...new Set(m.outs.filter(Boolean))].join(", one ")}` : ""}.` : ""; return; }
  if (m.taste) { taste = m.taste; try { localStorage.setItem(KEPT, taste); } catch { /* (As above.) */ } liked(m.likes); return; }
  if (m.track) return grown(m.track);
  if ("told" in m) return netSays(m.told ? "The voice has been told from the band: from the next litter on it is cut by itself." : "Nobody sings in it, the net says.");
  if (m.note) return say(m.note);
  if (m.wrong) { say(`That did not work: ${m.wrong}. ${m.does === "open" ? "Try another song." : "Try again."}`); if (m.does === "open") state("empty"); }
  if (m.done || m.stopped || m.wrong) { if (m.done !== "parts") job = null; buttons(); }
}
function liked({ likes, not }) { by("taste").textContent = likes.length || not.length ? `You seem to like ${likes.join(", ") || "nothing yet"}${not.length ? `; not ${not.join(", ")}` : ""}. This is remembered here, for the next song too.` : ""; }
function stopped() { worker?.postMessage({ does: "stop" }); by("doing").textContent = "Stopped."; }

// ---- A litter ----
function born(p, part) {
  p.kept = p.out = false; all.set(p.id, p); by("done").value = part;
  if (fresh) { litters.push([]); litter = []; fresh = false; }
  litters.at(-1).push(p.id); litter.push(p.id);
  ring.add(p.id, p.l, p.r); p.l = p.r = null; p.sounds = true;
  if (litter.length === 1) { state("ready"); hear(p.id); if (!sound.paused || paused) { /* he listens to something else, or to nothing */ } else ring.play().then(buttons, () => {}); }
  // (Those before are let go of, the oldest first, but what was kept stays.)
  const old = [...all.values()].filter((x) => x.sounds && !litter.includes(x.id) && !x.kept && x.id !== heard); for (const x of old.slice(0, Math.max(0, ring.voices.size - SOUNDS))) x.sounds = false;
  ring.keep([...all.values()].filter((x) => x.sounds).map((x) => x.id));
  drawn();
}
let paused = false;
function hear(id) { const p = all.get(id); if (!p?.sounds) return say("That one is no longer in memory. Breed on from what is here."); heard = id; ring.hear(id); say(); drawn(); }
function choose(id, what) { const p = all.get(id); if (!p) return; p.kept = what === "kept" && !p.kept; p.out = what === "out" && !p.out; if (p.kept) p.out = false; drawn(); }
function drawn() {
  const box = by("litter"), ones = litter.map((id) => all.get(id));
  // (Whoever is somewhere else in the family is shown beside them.)
  if (heard && !litter.includes(heard)) ones.push(all.get(heard));
  const had = document.activeElement?.dataset?.for;
  box.replaceChildren(...ones.map((p, i) => {
    const d = document.createElement("article"); d.className = `pup ${p.id === heard ? "heard" : ""} ${p.kept ? "kept" : ""} ${p.out ? "out" : ""}`; d.dataset.id = p.id;
    const b = document.createElement("button"), name = document.createElement("b"), small = document.createElement("small"), c = document.createElement("canvas"); b.type = "button"; b.className = "hear"; b.dataset.for = `${p.id} hear`; b.setAttribute("aria-pressed", String(p.id === heard));
    name.textContent = `${i + 1}  ${p.name}`; small.textContent = `${p.told.join(", ")}. ${p.from.length ? `From ${p.from.map((x) => `number ${x}`).join(" and ")}` : "A stranger"}${p.said ? `; the critic says it ${p.said}` : ""}.`;
    b.append(name, small, c); b.addEventListener("click", () => { hear(p.id); sounding(); });
    const deck = document.createElement("div"); deck.className = "deck";
    for (const [what, text, cls] of [["kept", "Fire", "fire"], ["out", "Out", "no"]]) { const k = document.createElement("button"); k.type = "button"; k.className = cls; k.textContent = text; k.dataset.for = `${p.id} ${what}`; k.setAttribute("aria-pressed", String(p[what])); k.addEventListener("click", () => choose(p.id, what)); deck.append(k); }
    d.append(b, deck); return d;
  }), ...(job === "litter" || job === "open" ? Array.from({ length: Math.max(0, MANY - litter.length) }, () => { const d = document.createElement("div"); d.className = "pup empty"; d.textContent = "Not born yet"; return d; }) : []));
  if (had) box.querySelector(`[data-for="${had}"]`)?.focus();
  if (litters.length) { show("family", true); family(by("tree"), litters, all, heard, (id) => { hear(id); sounding(); }); }
  buttons(); painted();
}
/** Lets the litter sound, and nothing else. */
function sounding() { paused = false; sound.pause(); ring.play().then(buttons, (e) => say(`This browser does not let the page sound: ${e.message}`)); }
function buttons() {
  const busy = !!job, any = [...all.values()].some((p) => p.kept);
  by("play").textContent = ring.on ? "Pause" : "Play"; by("next").textContent = any ? "Breed on from what is fire" : "Four others"; by("next").disabled = busy || !litter.length;
  by("grow").disabled = by("another").disabled = by("other").disabled = busy || !heard; show("stop", busy && document.body.dataset.state === "ready"); show("done", busy); if (!busy && /^(Breeding|Listening|Playing)/.test(by("doing").textContent)) by("doing").textContent = "";
  by("listen").textContent = sound.paused ? "Play" : "Pause";
  for (const i of by("locks").querySelectorAll("input")) i.disabled = !any && !i.checked;
}
function bred() {
  if (job || !litter.length) return;
  const ones = [...all.values()], kept = ones.filter((p) => p.kept), lately = kept.filter((p) => litter.includes(p.id)), from = lately.length ? lately : kept.slice(-2), locked = from.length ? [...by("locks").querySelectorAll("input:checked")].map((i) => i.value) : [];
  // (The one he hears is the one whose parts are held.)
  from.sort((a, b) => (b.id === heard) - (a.id === heard));
  fresh = true; by("doing").textContent = "Breeding"; asked({ does: "litter", kept: from.map((p) => p.id), thrown: ones.filter((p) => p.out).map((p) => p.id), locked, heardOnes: [...litter] });
}
function grow() { if (!job && heard) { by("doing").textContent = "Playing it through"; asked({ does: "grow", id: heard }); } }
let asks = 0; function another() { if (!job && heard) { by("doing").textContent = "Breeding one by itself"; asked({ does: "another", n: ++asks }); } }

// ---- A track ----
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function grown(t) { t.blob = new Blob([t.wav], { type: "audio/wav" }); t.url = URL.createObjectURL(t.blob); t.wav = null; t.song = song.name; tracks.push(t); const old = tracks.length > 4 ? tracks.shift() : null; if (old) URL.revokeObjectURL(old.url); picked(t); say(`${t.name} is a track now, ${clock(t.seconds)} long.`); }
function picked(t, plays = true) {
  track = t; show("track", true); by("title").textContent = t.name; by("about").textContent = `${clock(t.seconds)}, ${t.tempo.toFixed(0)} BPM. ${t.told.join(", ")}.`; sound.src = t.url; const a = by("save"); a.href = t.url; a.download = `${t.song} (${t.name}).wav`;
  const list = by("tracks"); list.hidden = tracks.length < 2; list.replaceChildren(...tracks.map((x) => { const li = document.createElement("li"), b = document.createElement("button"); b.type = "button"; b.textContent = `${x.name}, ${clock(x.seconds)}`; if (x === t) b.setAttribute("aria-current", "true"); b.addEventListener("click", () => picked(x)); li.append(b); return li; }));
  if (plays) { ring.pause(); sound.play().catch(() => say("Press Play to hear it.")); } buttons(); by("track").scrollIntoView({ block: "nearest" });
}
function listen() { if (sound.paused) { ring.pause(); sound.play().catch((e) => say(`It cannot be played: ${e.message}`)); } else sound.pause(); }
for (const e of ["play", "pause", "ended"]) sound.addEventListener(e, buttons);
sound.addEventListener("error", () => { if (sound.src && track) say("This browser cannot play the track, but it can still be saved."); });
by("seek").addEventListener("input", (e) => { if (track) sound.currentTime = e.target.value * track.seconds; });
const NAMES = { open: "It begins", breath: "A breath", rise: "Winding up", drop: "Drop", close: "It ends" };

// ---- What moves ----
function painted() {
  for (const d of document.querySelectorAll(".pup[data-id]")) { const p = all.get(Number(d.dataset.id)); if (p) cuts(d.querySelector("canvas"), p.picture, p.id === heard && ring.long ? ring.at / ring.long : null); }
  if (track && !by("track").hidden) { const at = sound.currentTime / track.seconds || 0; shape(by("wave").querySelector("canvas"), track, at); if (document.activeElement !== by("seek") || !sound.paused) by("seek").value = at; by("time").textContent = `${clock(sound.currentTime)} / ${clock(track.seconds)}`; by("scene").textContent = NAMES[track.scenes.find((s) => sound.currentTime < s.to)?.kind] ?? ""; }
}
(function moves() { if (document.body.dataset.state === "ready" && (ring.on || !sound.paused || track)) painted(); requestAnimationFrame(moves); })();
addEventListener("resize", painted);

// ---- Hands ----
for (const [value, text] of Object.entries(PARTS)) { const label = document.createElement("label"), i = document.createElement("input"); i.type = "checkbox"; i.value = value; label.append(i, text); by("locks").append(label); }
by("file").addEventListener("change", (e) => { const files = [...e.target.files]; e.target.value = ""; if (files.length) given(files); });
by("cancel").addEventListener("click", () => { opening++; closed(); songs.splice(songs.indexOf(song), 1); song = null; listed(); state("empty"); say("Stopped."); });
by("play").addEventListener("click", () => toggled()); by("next").addEventListener("click", bred); by("grow").addEventListener("click", grow); by("another").addEventListener("click", another); by("other").addEventListener("click", another); by("listen").addEventListener("click", listen); by("stop").addEventListener("click", stopped);
function toggled() { if (ring.on) { paused = true; ring.pause(); } else sounding(); buttons(); }
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.body.dataset.state !== "ready" || e.target.matches?.("input[type=checkbox]") && e.key === " ") return;
  const i = "123456789".indexOf(e.key), on = e.target.closest?.("button, a, [role=button], label");
  if (i >= 0 && e.key) { if (litter[i]) { hear(litter[i]); sounding(); } }
  else if (e.key === " " && !on) { if (!sound.paused || (track && !ring.on && paused === false && sound.currentTime > 0)) listen(); else toggled(); }
  else if (e.key === "Enter" && !on) bred(); else if (e.key === "f") choose(heard, "kept"); else if (e.key === "x") choose(heard, "out"); else if (e.key === "g") grow(); else if (e.key === "a") another(); else if (e.key === "s" && track) by("save").click(); else return;
  e.preventDefault();
});
addEventListener("dragover", (e) => { e.preventDefault(); document.body.classList.add("over"); }); addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("over"); });
addEventListener("drop", (e) => { e.preventDefault(); document.body.classList.remove("over"); given(e.dataTransfer.files); });
/** What a test asks. */
globalThis.breed = { get blob() { return track?.blob; }, get state() { return { state: document.body.dataset.state, job, litters: litters.length, litter: [...litter], all: all.size, heard, on: ring.on, at: ring.at, long: ring.long, track: track && { seconds: track.seconds, name: track.name, url: track.url }, tracks: tracks.length, net: song?.net ?? "", from: heard ? all.get(heard)?.from : [], taste }; } };
