// The page: a song is dropped, somebody writes a program about it, and edits it while it plays. What is on the screen is what runs; the listener may take the
// keyboard at any bar; and what is saved is what stands there.

import { Heard } from "./heard.js";
import { Host } from "./host.js";
import { LOOKS } from "./looks.js";
import { Strip } from "./strip.js";
import { FACE, Paper } from "../ghost/paper.js";
import { HOLD, held, resumed, touched, which, written } from "../ghost/timeline.js";
import { Unfit, kindOf, readMp3 } from "../hear/file.js";
import { author } from "../write/author.js";

const $ = (id) => document.getElementById(id), root = document.documentElement, body = document.body;
const paper = new Paper($("code")), strip = new Strip($("strip"));
/** What was dropped: `{ name, file, seed, heard, reel, looks, how }`, each heard when it is gone to. */
const songs = [];
/** What the page is at: the song, its remix, the commits, and the score once there is one. */
const at = { song: null, seed: 1, title: "", story: [], commits: [], next: null, score: null, heard: null, starts: [], shown: -1, hot: null };
let broken = null, wants = null;

const host = new Host((m) => {
  if (m.playing) playing(m.playing);
  else if (m.fault !== undefined) fault(m.fault, m.line);
  else if (m.ended) ended();
});
const ready = host.start().then(() => true, (e) => { broken = e.message; wrong(`This page could not start: ${e.message}`); return false; });
const time = (frames) => { const s = Math.max(0, Math.floor(frames / 48000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

// ---- Songs ----
const show = (state) => { body.dataset.state = state; $("door").hidden = state !== "empty"; $("work").hidden = state !== "working"; if (state !== "ready") $("run").hidden = true; };
const wrong = (says) => { $("wrong").textContent = says; };
function tabs() {
  $("songs").replaceChildren(...songs.map((s) => {
    const span = document.createElement("span"), go = document.createElement("button"), off = document.createElement("button");
    if (s === at.song || s === wants) span.dataset.now = "";
    go.textContent = s.wrong ? `${s.name}: no` : s.name; go.title = s.wrong ?? s.name; go.onclick = () => open(s); off.textContent = "×"; off.ariaLabel = `take ${s.name} off`; off.onclick = () => close(s);
    span.append(go, off); return span;
  }));
}
async function add(files) {
  const all = [...files].filter((f) => f instanceof File), own = all.map((file) => ({ name: file.name.replace(/\.[^.]+$/, "") || "a song", file, seed: 1 }));
  if (!own.length) return;
  songs.push(...own); wrong(""); tabs();
  // (Who hears something goes on hearing it.)
  if (!at.song && !wants) open(own[0]);
  else if (own.length === 1) open(own[0]);
}
/** Whoever hears it now, in a thread of his own: ended, he is gone at once. */
let ear = null;
function callOff() { ear?.terminate(); ear = null; wants = null; }
function close(song) {
  const i = songs.indexOf(song); if (i >= 0) songs.splice(i, 1);
  if (song === wants) { callOff(); if (at.song) show("ready"); else songs.length && !songs[0].wrong ? open(songs[0]) : show("empty"); }
  else if (song === at.song) { if (hand) leave(); host.stop(); Object.assign(at, { song: null, score: null, heard: null, commits: [], story: [] }); const next = songs.find((s) => !s.wrong); if (next) open(next); else show(wants ? "working" : "empty"); }
  tabs();
}
const stages = [...document.querySelectorAll("#work [data-stage]")];
function stage(name, part) {
  const k = stages.findIndex((p) => p.dataset.stage === name);
  stages.forEach((p, i) => { p.toggleAttribute("data-now", i === k); p.querySelector("progress").value = i < k ? 1 : i > k ? 0 : part; });
  $("hurry").hidden = name !== "apart";
}
/** An MP3 only a browser can read. */
async function decoded(file) {
  const { data } = await readMp3(file), sound = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(data).catch(() => { throw new Unfit("This browser cannot read that MP3. Try it as a WAV."); });
  return { l: sound.getChannelData(0).slice(), r: sound.getChannelData(Math.min(1, sound.numberOfChannels - 1)).slice() };
}
/** Songs that are kept as they were heard, by how long they are together (seconds): the others are heard again when they are gone to. */
const KEPT = 700;
async function open(song) {
  if (song === at.song && !wants) return;
  callOff(); wants = song; tabs();
  if (song.heard) { settle(song); return; }
  if (hand) leave();
  if (host.playing) host.pause();
  $("which").textContent = JSON.stringify(song.name); show("working"); stage("read", 0);
  const mine = () => wants === song;
  try {
    const kind = await kindOf(song.file), told = kind === "mp3" ? await decoded(song.file) : { file: song.file };
    if (!mine()) return;
    const got = await new Promise((done, no) => {
      ear = new Worker(new URL("../hear/worker.js", import.meta.url), { type: "module" });
      ear.onmessage = ({ data }) => { if (data.stage) stage(data.stage, data.part); else if (data.wrong) no(new Unfit(data.wrong)); else done(data); };
      ear.onerror = (e) => { e.preventDefault(); no(new Error(e.message || "the ear did not start")); };
      ear.postMessage(told, told.l ? [told.l.buffer, ...(told.r.buffer !== told.l.buffer ? [told.r.buffer] : [])] : []);
    });
    ear?.terminate(); ear = null;
    if (!mine()) return;
    Object.assign(song, got); song.used = performance.now();
    for (const old of songs.filter((s) => s.heard && s !== song).sort((a, b) => a.used - b.used)) { if (songs.reduce((n, s) => n + (s.heard?.seconds ?? 0), 0) <= KEPT) break; old.heard = old.reel = old.looks = null; }
    stage("write", 0.3);
    if (!await ready) throw new Error(broken);
    if (mine()) settle(song);
  } catch (e) {
    if (!mine()) return;
    ear?.terminate(); ear = null; wants = null;
    song.wrong = e instanceof Unfit ? e.message : `Something went wrong with this song: ${e.message}`;
    if (!(e instanceof Unfit)) console.error(e);
    songs.splice(songs.indexOf(song), 1); wrong(`${song.name}: ${song.wrong}`);
    if (at.song) { show("ready"); $("why").textContent = song.wrong; broken = song.wrong; setTimeout(() => { if (broken === song.wrong) broken = null; }, 6000); } else show("empty");
    tabs();
  }
}
/** A song that has been heard is on the machine, and somebody writes about it. */
function settle(song) {
  wants = null; at.song = song; song.used = performance.now();
  host.put(song.reel); strip.open(song);
  show("ready"); strip.fit(); tabs();
  remixed(song.seed);
}
function remixed(seed) {
  if (hand) leave();
  const { song } = at, { title, commits } = author(song.heard, seed);
  song.seed = seed; broken = null;
  Object.assign(at, { seed, title, commits, story: commits, next: null, score: null, heard: null, starts: about(commits), shown: -1, hot: null });
  paper.open(commits, LOOKS[(seed - 1 + song.name.length) % LOOKS.length]); paper.rests = null; paper.eye = undefined; paper.fit();
  strip.plays(null);
  root.style.setProperty("--weight", paper.look.weight); root.style.setProperty("--loud", paper.look.loud);
  $("title").textContent = title; $("why").textContent = commits[0].why; document.title = `${title} · ${song.name}`;
  log();
  $("run").hidden = !!host.out && host.context.state === "running";
  launch(commits);
}
/** It is over: the next song, if there is one; or the same again. */
function ended() {
  if (hand) { again(); return; }
  const next = songs[songs.indexOf(at.song) + 1];
  if (next && !next.wrong) open(next); else { host.pause(); launch(at.commits); }
}

// ---- What is played ----
function playing(score) {
  if (at.next) { at.commits = at.next; at.next = null; paper.follow(at.commits); log(); at.shown = -1; }
  if (hand) { hand.slip = null; slip(); }
  at.score = score; at.heard = new Heard(score); paper.lights(score.light); strip.plays(score); at.starts = at.commits.map((c) => score.at[c.bar]);
  $("seek").max = score.at.at(-1); $("long").textContent = time(score.at.at(-1));
  // (The line below is the remix from end to end: how hot each part of it is.)
  const end = score.at.at(-1), stops = score.sections.flatMap((s) => { const a = (100 * score.at[s.bar]) / end, b = (100 * score.at[s.bar + s.bars]) / end, c = s.heat >= 0.99 ? "var(--ink)" : `color-mix(in srgb, var(--dim) ${Math.round(35 + 45 * s.heat)}%, transparent)`; return [`${c} ${a.toFixed(2)}%`, `${c} calc(${b.toFixed(2)}% - 2px)`, `transparent calc(${b.toFixed(2)}% - 2px)`, `transparent ${b.toFixed(2)}%`]; });
  $("seek").style.setProperty("--parts", `linear-gradient(90deg, ${stops.join(", ")})`);
}
/** Where the commits lie before anybody has reckoned them. */
const about = (commits) => commits.map((c) => c.bar * 48000 * 1.4);
const what = (commits) => ({ title: at.title, commits: commits.map(({ bars, bar, why, drop, anew, text }) => ({ bars, bar, why, drop, anew, text })) });
/** Those commits are what is played from here on: from a bar of what is heard, or from bar `bar`. */
function launch(commits, { keep = false, bar = 0 } = {}) { at.next = commits === at.commits ? null : commits; return host.open(what(commits), `remix/${at.seed}`, { keep, bar }); }
/** What is wrong, in one line; what was heard goes on. */
function fault(says, row) {
  if (!hand) { broken = says; $("why").textContent = says; return; }
  hand.slip = { says: says.replace(/^"[^"]*", (?:row \d+: )?/, ""), row: row ?? Number(/row (\d+):/.exec(says)?.[1] ?? 0) }; at.next = null; slip();
}
const span = (text) => Object.assign(document.createElement("span"), { textContent: text });
/** The commits as they stand in the log. */
function log() {
  $("log").replaceChildren(...at.commits.map((c, i, all) => {
    const li = document.createElement("li"), b = document.createElement("button");
    if (c.drop) li.className = "drop";
    // (Of what is still being typed only the last is a commit.)
    li.hidden = !!c.work && all[i + 1]?.work === c.work;
    b.append(span(c.hash), span(c.why)); b.ariaLabel = `go to: ${c.why}`; b.onclick = () => goTo(c.bar);
    li.append(b); return li;
  }));
}
/** To a bar: it is begun there. */
async function goTo(bar) {
  if (!at.song) return;
  await sound();
  if (hand) { const { k } = hand, own = at.story, said = taken(); leave(); launch(resumed(at.commits, now(1.2), own, k, said), { bar }); }
  else launch(at.commits, { bar });
}
async function sound() {
  $("run").hidden = true;
  try { await host.sound(); if (host.context.state !== "running") await host.resume(); } catch (e) { broken = e.message; $("why").textContent = e.message; }
}
async function toggle() { if (!at.song) return; if (!host.out || host.context.state !== "running") await sound(); else await host.pause(); }

// ---- The listener's own hand ----
/** What he who types is at, or nothing: the ghost waits meanwhile. `k` is the commit of the ghost's own story that he was at. */
let hand = null, works = 0;
/** The bar after next to come, some seconds on. */
function now(more) { const { at: bars } = at.score, frame = host.frame + more * 48000; let b = 0; while (b + 1 < bars.length && bars[b] < frame) b++; return Math.max(1, b); }
const typed = $("hand"), mine = $("mine");
/** Somebody puts his hand into the code, at a place of the page or where the ghost has his. */
async function enter(x = null, y = null) {
  if (hand || !at.song || body.dataset.state !== "ready") return;
  if (!host.playing) await sound();
  for (let i = 0; i < 400 && !at.score; i++) await new Promise((r) => setTimeout(r, 50));
  if (!at.score || hand) return;
  const bar = now(1.4), k = which(at.commits, bar), base = at.commits[k], spot = x === null ? null : paper.spot(x, y);
  hand = { k: Math.max(0, at.story.findIndex((c) => c.hash === (at.commits.slice(0, k + 1).findLast((c) => !c.by) ?? base).hash)), base: base.text, said: base.text, work: ++works, first: works, slip: null };
  body.classList.add("mine"); $("why").hidden = true; mine.hidden = false; mine.value = ""; mine.placeholder = "say why"; $("edit").textContent = "give back"; $("git").textContent = "git commit -m";
  typed.hidden = false; typed.value = base.text;
  paper.fit();
  hand.pad = Math.max(0, -paper.top); fitted();
  typed.scrollTop = Math.max(0, paper.top);
  const rows = base.text.split("\n"), row = Math.min(rows.length - 1, spot ? (rows[spot.row] === spot.text ? spot.row : Math.max(0, rows.indexOf(spot.text))) : Math.floor(paper.cursor?.y ?? 0));
  const place = rows.slice(0, row).reduce((n, r) => n + r.length + 1, 0) + Math.min(rows[row].length, spot ? spot.col : rows[row].length);
  typed.focus({ preventScroll: true }); typed.setSelectionRange(place, place);
  scrolled();
  launch(held(at.commits, bar), { keep: true });
}
/** His letters lie on those that are drawn, however wide the page is just now. */
function fitted() { if (hand) Object.assign(typed.style, { font: `${paper.look.weight} ${paper.size}px/${paper.step}px ${FACE}`, padding: `${hand.pad + (paper.narrow ? 14 : 30)}px 24px ${paper.height * 0.4}px ${paper.gutter}px` }); }
const scrolled = () => { if (hand) paper.mine = { ...paper.mine, text: typed.value, top: typed.scrollTop - hand.pad, left: typed.scrollLeft, slip: hand.slip?.row }; };
/** What he has written is heard from the next bar on. */
function commit() {
  if (!hand || typed.value === hand.said) return;
  hand.said = typed.value;
  if (!at.next && typed.value === at.commits.at(-1).text) return;
  const bar = now(1.2), why = `you: ${touched(hand.base, typed.value)}`;
  mine.placeholder = why;
  launch(written(at.commits, bar, { text: typed.value, why, work: hand.work, k: hand.k, hash: hashed(typed.value, bar) }), { keep: true });
}
const hashed = (text, bar) => { let h = 0x811c9dc5; for (const c of `${text}/${bar}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193); return (h >>> 0).toString(36).padStart(7, "0").slice(-7); };
/** `git commit -m`: what is there has a name, and what comes is another. */
function named() {
  const said = mine.value.trim();
  if (!said) { typed.focus(); return; }
  commit();
  for (const all of [at.commits, at.next ?? []]) for (const c of all) if (c.work === hand.work) c.why = said;
  hand.work = ++works; hand.base = typed.value;
  mine.value = ""; mine.placeholder = "say why"; log(); at.shown = -1; typed.focus();
}
/** Nobody goes on with it: what stands there, once more from its first bar. */
function again() { const last = at.commits.at(-1); launch([{ ...last, bar: 0, bars: HOLD, drop: true, by: "you" }]); }
/** He takes his hand out. */
function leave() {
  hand = null; paper.mine = null; paper.cursor = null; typed.hidden = true; typed.blur(); mine.hidden = true; $("why").hidden = false; $("edit").textContent = "edit";
  body.classList.remove("mine", "slip"); $("git").textContent = "git commit -m"; clearTimeout(waits);
}
/** What of his has been heard, by the name of the last of it. */
const taken = () => at.commits.findLast((c) => c.by && c.work >= hand.first)?.why ?? "";
/** And the ghost goes on where he was. */
function release() { if (!hand) return; const { k } = hand, said = taken(), bar = now(1.2); leave(); launch(resumed(at.commits, bar, at.story, k, said), { keep: true }); }
function slip() { body.classList.toggle("slip", !!hand?.slip); $("git").textContent = hand?.slip ? `${hand.slip.row ? `row ${hand.slip.row}: ` : ""}${hand.slip.says}` : "git commit -m"; scrolled(); }
let waits = 0;
typed.addEventListener("input", () => { if (hand.slip) { hand.slip = null; slip(); } scrolled(); clearTimeout(waits); waits = setTimeout(commit, 700); });
typed.addEventListener("scroll", scrolled);
typed.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { e.preventDefault(); release(); }
  else if ((e.ctrlKey || e.metaKey) && (e.key === "Enter" || e.key === "s")) { e.preventDefault(); clearTimeout(waits); commit(); mine.focus(); }
});
mine.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); named(); } else if (e.key === "Escape") { e.preventDefault(); release(); } });

// ---- Saving ----
let saving = false;
async function save() {
  if (saving || !at.song || !at.commits.length) return;
  saving = true; $("save").disabled = true;
  const says = $("save").textContent, { name } = at.song, { title } = at;
  try {
    const file = await host.save(what(at.commits), `remix/${at.seed}`, (x) => { $("save").textContent = `${Math.round(100 * x)}%`; }), a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([file], { type: "audio/wav" })); a.download = `${name} - ${title}.wav`.replace(/[\\/:*?"<>|]/g, ""); a.click();
    globalThis.ghost.saved = { blob: new Blob([file]), bytes: file.byteLength, name: a.download, url: a.href };
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } catch (e) { $("why").textContent = `It could not be saved: ${e.message}`; broken = e.message; }
  finally { saving = false; $("save").disabled = false; $("save").textContent = says; }
}

// ---- Drawing ----
let last = 0, seeking = false;
function follow({ k, doing, hot }) {
  if (hot !== at.hot) { at.hot = hot; const c = paper.look[hot ? "hot" : "still"]; for (const x of ["paper", "ink", "dim", "tune", "gone", "come"]) root.style.setProperty(`--${x}`, c[x]); }
  const why = at.commits[k + (doing ? 1 : 0)]?.why ?? "";
  if (!broken) { const said = doing ? why.slice(0, Math.ceil(why.length * Math.min(1, doing * 1.15))) : why; if ($("why").textContent !== said) $("why").textContent = said; }
  if (k !== at.shown) {
    at.shown = k;
    [...$("log").children].forEach((li, i) => { li.classList.toggle("past", i < k); li.classList.toggle("now", i === k); });
    const li = $("log").children[k], log = $("log");
    if (li && log.scrollHeight > log.clientHeight + 4) log.scrollTo({ top: li.offsetTop - log.offsetTop - log.clientHeight * 0.45, behavior: paper.calm.matches ? "auto" : "smooth" });
  }
  const says = host.playing ? "pause" : "play";
  if ($("play").textContent !== says) $("play").textContent = says;
}
/** Seconds before the end of what is held that more of it is asked for. */
const SOON = 20;
function draw(t) {
  requestAnimationFrame(draw);
  const dt = Math.min(0.1, (t - last) / 1000); last = t;
  if (body.dataset.state !== "ready" || !at.commits.length) return;
  const frame = at.score ? host.frame : 0, seen = paper.draw({ frame, starts: at.starts, lit: at.heard?.at(frame) ?? [], score: at.score, trace: at.score && host.playing ? host.trace(frame) : null, dt });
  if (seen) follow(seen);
  strip.draw(frame, paper.look[at.hot ? "hot" : "still"]);
  if (at.score && !seeking) { $("seek").value = Math.round(frame); $("time").textContent = time(frame); $("seek").ariaValueText = `${time(frame)} of ${time(at.score.at.at(-1))}`; }
  if (hand && at.score && !at.next && (now(0) > at.score.at.length - 10 || at.score.at.at(-1) - frame < SOON * 48000)) { const more = held(at.commits, now(1.2)); if (more.at(-1).bars > at.commits.at(-1).bars + 8) launch(more, { keep: true }); }
}

// ---- What is pressed ----
$("choose").onclick = $("add").onclick = () => $("file").click();
$("file").onchange = () => { add($("file").files); $("file").value = ""; };
$("cancel").onclick = () => { if (wants) close(wants); };
$("hurry").onclick = () => { ear?.postMessage({ hurry: true }); $("hurry").hidden = true; };
$("run").onclick = sound; $("play").onclick = toggle; $("save").onclick = save;
$("again").onclick = () => { if (at.song) remixed(at.seed + 1); };
$("edit").onclick = () => (hand ? release() : enter());
$("code").addEventListener("click", (e) => { const b = $("code").getBoundingClientRect(); enter(e.clientX - b.left, e.clientY - b.top); });
const barAt = (frame) => { const { at: bars } = at.score; let b = 0; while (b + 2 < bars.length && bars[b + 1] <= frame) b++; return b; };
$("seek").addEventListener("input", () => { seeking = true; $("time").textContent = time(Number($("seek").value)); });
$("seek").addEventListener("change", () => { seeking = false; if (at.score) goTo(barAt(Number($("seek").value))); });
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.target === typed || e.target === mine || body.dataset.state !== "ready") return;
  if (e.key === " " && !e.target.closest("button")) { e.preventDefault(); toggle(); }
  else if (e.target === $("seek")) return;
  else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); const c = at.commits[at.shown + 1]; if (c) goTo(c.bar); }
  else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); goTo(at.commits[Math.max(0, at.shown - 1)].bar); }
  else if (e.key === "n") $("again").click();
  else if (e.key === "e") { e.preventDefault(); enter(); }
  else if (e.key === "s") save();
  else if (e.key === "Escape") release();
});
for (const what of ["dragenter", "dragover"]) addEventListener(what, (e) => { e.preventDefault(); body.classList.add("over"); });
addEventListener("dragleave", (e) => { if (!e.relatedTarget) body.classList.remove("over"); });
addEventListener("drop", (e) => { e.preventDefault(); body.classList.remove("over"); add(e.dataTransfer?.files ?? []); });
visualViewport?.addEventListener("resize", () => root.style.setProperty("--tall", document.activeElement === typed || document.activeElement === mine ? `${visualViewport.height}px` : "100dvh"));
new ResizeObserver(() => { paper.fit(); strip.fit(); fitted(); scrolled(); }).observe($("sheet"));

globalThis.ghost = { host, at, songs, paper, goTo, enter, release, typed, get wants() { return wants; } };
show("empty");
requestAnimationFrame(draw);
