// node test/browser.js SONG.wav [SONG.mp3]: the page as somebody uses it, in a real Firefox without a window: from a file to a remix that plays to a WAV that is saved, with the net and without it.
// It says what holds and what does not, and leaves pictures in out/page.
import { mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { join, resolve } from "node:path";
import { serve } from "../serve.js";
import { firefox } from "./firefox.js";
import { loop, song, wavFile } from "./tracks.js";

const [given, mp3] = process.argv.slice(2), server = await serve(0), site = `http://localhost:${server.address().port}/`;
let failed = 0;
const check = (what, holds, seen = "") => { if (!holds) failed++; console.log(`${holds ? "holds" : "FAILS"}  ${what}${seen === "" ? "" : `  (${seen})`}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const kept = resolve("out/saved");
rmSync(kept, { recursive: true, force: true }); mkdirSync(kept, { recursive: true }); mkdirSync("out/page", { recursive: true });
const b = await firefox({ prefs: { "browser.download.folderList": 2, "browser.download.dir": kept, "browser.download.useDownloadDir": true, "browser.download.manager.showWhenStarting": false, "browser.download.alwaysOpenPanel": false } });
const picture = (name, w = 1280, h = 800) => b.picture(`out/page/${name}.png`, w, h);
/** Gives the page files, as a hand would by the button. A large one goes in pieces. */
const give = async (...files) => {
  await b.run(() => { globalThis.sent = []; });
  for (const [name, bytes] of files) { const text = Buffer.from(bytes).toString("base64"), each = 4e6; await b.run((name) => { sent.push([name, []]); }, name); for (let i = 0; i < text.length; i += each) await b.run((t) => { sent.at(-1)[1].push(Uint8Array.from(atob(t), (c) => c.charCodeAt(0))); }, text.slice(i, i + each)); }
  await b.run(() => { const all = new DataTransfer(), input = document.getElementById("file"); for (const [name, parts] of sent) all.items.add(new File(parts, name)); input.files = all.files; input.dispatchEvent(new Event("change")); });
};
const state = () => b.run(() => { const by = (id) => document.getElementById(id), s = by("sound"), t = splice.shown; return { state: document.body.dataset.state, say: by("say").textContent, stage: by("work").hidden ? "" : by("stage").textContent, part: by("part").textContent, seed: t?.seed ?? 0, busy: !!splice.job, songs: splice.songs.length, made: splice.songs.map((x) => x.takes.length), title: by("title").textContent, facts: by("facts").textContent, paused: s.paused, at: s.currentTime, long: s.duration || 0, seconds: t?.seconds ?? 0, again: by("again").textContent, play: by("play").textContent, same: !!t && s.src === by("save").href, without: splice.songs[0]?.without ?? "", pieces: splice.songs[0]?.facts?.atoms.count ?? 0, burning: splice.map.burning.size, now: by("now").textContent }; });
const until = async (test, ms = 600000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(100)) { const s = await state(); if (test(s)) return s; } return null; };
const click = (id) => b.run((id) => document.getElementById(id).click(), id), press = (key, id = null) => b.run((key, id) => { (id ? document.getElementById(id) : document.body).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); }, key, id);
const wav = async ({ l, r }) => Buffer.from(await wavFile([l, r]).arrayBuffer());

try {
  await b.go(site);
  await picture("empty"); await picture("empty-phone", 375, 812);
  check("nothing hangs over the side of an empty page on a telephone", await b.run(() => document.documentElement.scrollWidth <= innerWidth));
  await give(["notes.pdf", Buffer.from("%PDF-1.7 no song at all")]);
  check("what is no song is turned away in words", (await until((s) => /neither an MP3 nor a WAV/.test(s.say), 8000)) !== null, (await state()).say);
  await b.run(() => { for (const x of [...splice.songs]) document.querySelector("#songs .off")?.click(); }); await b.go(site);
  await give(["silence.wav", await wav({ l: new Float32Array(96000), r: new Float32Array(96000) })]);
  check("silence is turned away in words", (await until((s) => /nothing to be heard/.test(s.say), 8000)) !== null, (await state()).say);
  await b.go(site);

  // ---- A song, with the net ----
  await b.run(() => { globalThis.gap = 0; let last = performance.now(); setInterval(() => { const t = performance.now(); gap = Math.max(gap, t - last); last = t; }, 10); });
  const bytes = given ? readFileSync(given) : await wav(song({ bars: 24 }));
  await give(["a song.wav", bytes]);
  await b.run(() => new Promise((done) => setTimeout(() => { globalThis.gap = 0; done(); }, 200)));
  let t = Date.now();
  check("it says at once what it is at", (await until((s) => s.state === "working" && s.stage, 3000)) !== null);
  const net = await until((s) => /voice from the drums/.test(s.stage) && Number.parseInt(s.part) > 0, 240000);
  check("the net is at work", net !== null && !net.without, JSON.stringify(net ?? await state()));
  await picture("working");
  const one = await until((s) => s.state === "ready" && !s.busy);
  check("a song becomes a remix, told apart by the net", one?.seed === 1 && one.same && !one.without && !/rule of thumb/.test(one.facts), JSON.stringify(one ?? await state()));
  console.log(`  ${one?.facts}; in ${((Date.now() - t) / 1000).toFixed(0)} s, for ${one?.seconds.toFixed(0)} s of remix; the page was held up ${(await b.run(() => gap)).toFixed(0)} ms at most`);
  check("the page was not held up", (await b.run(() => gap)) < 400);
  check("what is played is as long as what was made", (await until((s) => s.long > 0, 5000)) && Math.abs((await state()).long - one.seconds) < 0.05);
  await press(" ");
  check("the space bar plays it", (await until((s) => !s.paused && s.at > 0.5, 10000)) !== null);
  await b.run(() => { const s = document.getElementById("seek"); s.value = 450; s.dispatchEvent(new Event("input")); });
  const there = await until((s) => Math.abs(s.at / s.long - 0.45) < 0.04 && s.burning > 0, 6000);
  check("it goes where it is told, and the pieces that sound burn", there !== null, `${there?.burning} burn, ${there?.now}`);
  await wait(1500); await picture("ready"); await picture("ready-phone", 375, 812);
  check("nothing hangs over the side on a telephone", await b.run(() => document.documentElement.scrollWidth <= innerWidth));
  check("what can be pressed is large enough for a finger", await b.run(() => [...document.querySelectorAll("button, a.key")].filter((x) => x.offsetParent && x.getBoundingClientRect().height < 39.5).map((x) => x.textContent).join()) === "");
  await press(" ");
  check("the space bar stops it", (await until((s) => s.paused, 3000)) !== null);

  // ---- The pieces ----
  await b.run(() => { globalThis.heardOf = 0; const old = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...x) { heardOf += this.buffer.length; return old.apply(this, x); }; });
  await b.run(() => { const m = document.getElementById("map"), i = splice.map.atoms.count >> 1, [x, y] = splice.map.place(i), r = m.getBoundingClientRect(), at = { clientX: r.left + x, clientY: r.top + y, pointerId: 1, bubbles: true }; m.setPointerCapture = () => {}; m.dispatchEvent(new PointerEvent("pointerdown", at)); m.dispatchEvent(new PointerEvent("pointerup", at)); });
  await wait(700);
  const atom = await b.run(() => ({ heard: heardOf, about: document.getElementById("about").textContent, open: !document.getElementById("atom").hidden, chosen: splice.map.chosen }));
  check("a piece that is touched is told of and heard", atom.open && atom.heard > 500 && / s, from bar /.test(atom.about), JSON.stringify(atom));
  await press("ArrowRight", "map"); await wait(400);
  const walked = await b.run(() => splice.map.chosen);
  check("the arrow keys go from piece to piece", walked !== atom.chosen && walked >= 0);
  // The pieces that were heard longest are banned, by hand, and one that was not heard is favoured.
  const picked = await b.run(() => { const m = new Map(), l = splice.shown.lights; for (let i = 0; i < l.length; i += 3) m.set(l[i + 2], (m.get(l[i + 2]) ?? 0) + l[i + 1]); const best = [...m].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id]) => id), kind = splice.map.atoms.kind, sings = kind.some((k) => k < 2) ? [0, 1] : [8, 9], not = [...kind.keys()].filter((i) => sings.includes(kind[i]) && splice.map.atoms.long[i] > 0.1 && !best.includes(i)).sort((a, b) => (m.get(a) ?? 0) - (m.get(b) ?? 0))[0] ?? -1; for (const id of best) { splice.map.choose(id, "look"); document.getElementById("ban").click(); } if (not >= 0) { splice.map.choose(not, "look"); document.getElementById("favour").click(); } return { best, not }; });
  await picture("chosen"); await picture("chosen-phone", 375, 812);
  check("nothing hangs over the side on a telephone when one has chosen", await b.run(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll("footer .key, #atom .key")].every((x) => x.getBoundingClientRect().right <= innerWidth)));
  t = Date.now(); await press("n");
  check("another is asked for by a key, and says how far it is", (await until((s) => s.busy && /Cancel/.test(s.again), 3000)) !== null);
  const two = await until((s) => s.seed === 2 && !s.busy);
  check("another remix comes, faster", two?.same, `${((Date.now() - t) / 1000).toFixed(0)} s, ${two?.facts}`);
  const obeyed = await b.run((best, not) => { const l = splice.shown.lights; let bad = 0, good = 0; for (let i = 2; i < l.length; i += 3) { if (best.includes(l[i])) bad++; if (l[i] === not) good++; } return { bad, good }; }, picked.best, picked.not);
  check("it obeys: what was banned is not in it, what is favoured is", obeyed.bad === 0 && picked.not >= 0 && obeyed.good > 0, JSON.stringify({ ...picked, ...obeyed }));
  await click("again"); await wait(400); await click("again");
  const off = await until((s) => !s.busy, 2000); await wait(1500);
  check("a remix that is called off stays off, and the last one stays", off?.seed === 2 && (await state()).seed === 2 && !(await state()).busy);
  await b.run(() => document.querySelector("#takes button").click());
  check("one can go back to the first", (await state()).seed === 1);
  const seconds = (await state()).seconds;
  await click("save");
  let saved = null;
  for (let k = 0; k < 100 && !saved; k++) { await wait(200); const name = readdirSync(kept).find((x) => x.endsWith(".wav")); if (name && !readdirSync(kept).some((x) => x.endsWith(".part"))) { const all = readFileSync(join(kept, name)); if (all.length > 1e6) { let top = 0; for (let i = 44; i + 1 < all.length; i += 14) top = Math.max(top, Math.abs(all.readInt16LE(i))); saved = { name, head: all.toString("latin1", 0, 4) + all.toString("latin1", 8, 12), seconds: (all.length - 44) / 4 / 48000, top }; } } }
  check("what is saved is a WAV on the disk, of all of it", saved?.head === "RIFFWAVE" && Math.abs(saved.seconds - seconds) < 0.01 && saved.top > 9000, JSON.stringify(saved));

  // ---- Several, and a folder ----
  const round = await wav(loop());
  await give(["one.wav", round], ["two.wav", round]);
  await until((s) => s.songs === 3 && s.busy, 4000); await picture("several");
  const all = await until((s) => s.made.every((n) => n > 0) && !s.busy);
  check("songs that are added are made while the first stays open", all?.title === "a song" && all.songs === 3, JSON.stringify(all?.made));
  await b.run(() => { const s = document.getElementById("sound"); return s.play().then(() => { s.currentTime = s.duration - 0.4; }); });
  check("when one is over the next begins", (await until((s) => s.title === "one" && !s.paused, 8000)) !== null);
  await b.run(() => { while (splice.songs.length) document.querySelector("#songs .off").click(); });
  check("songs that are taken off are gone, and the page is as it was", (await state()).state === "empty");
  await give(["again.wav", bytes]); await until((s) => /voice from the drums/.test(s.stage), 20000); await wait(800); await click("cancel"); await wait(1200);
  check("the net can be called off in its middle", (await state()).state === "empty" && !(await state()).busy);
  await give(["quick.wav", bytes]); await until((s) => /voice from the drums/.test(s.stage), 20000); await wait(500); await click("hurry");
  const quick = await until((s) => s.state === "ready" && !s.busy, 180000);
  check("the net need not be waited for", quick !== null && /rule of thumb/.test(quick.facts), quick?.facts);
  await b.run(() => { while (splice.songs.length) document.querySelector("#songs .off").click(); });
  if (mp3) { await give(["song.mp3", readFileSync(mp3)]); await until((s) => /voice from the drums/.test(s.stage) || s.say, 30000); await click("hurry"); const made = await until((s) => (s.state === "ready" && !s.busy) || s.say, 180000); check("an MP3 becomes a remix", made?.state === "ready", JSON.stringify(made)); }
  const asked = await b.run(() => performance.getEntriesByType("resource").map((e) => e.name).filter((n) => !n.startsWith(location.origin) && !/^(blob|data):/.test(n)));
  check("it asks nobody for anything", asked.length === 0, asked.join(" "));
  const clear = b.log.filter((x) => x.startsWith("error"));
  check("no error is left in the log", clear.length === 0, clear.join("; ").slice(0, 600));

  // ---- Where neither the net nor a page shut off from others can be had ----
  const poor = await new Promise((done) => { const s = createServer(async (q, a) => { if (/^\/(vendor|models)\//.test(q.url)) { a.writeHead(404).end(); return; } const r = await fetch(new URL(q.url, site)); a.writeHead(r.status, Object.fromEntries(["content-type", "content-security-policy"].map((h) => [h, r.headers.get(h) ?? "text/plain"]))).end(Buffer.from(await r.arrayBuffer())); }).listen(0, "127.0.0.1", () => done(s)); });
  await b.go(`http://localhost:${poor.address().port}/`);
  check("this page is not shut off from others", !(await b.run(() => crossOriginIsolated)));
  await give(["a song.wav", bytes]);
  const bare = await until((s) => s.state === "ready" && !s.busy, 240000);
  check("without the net a song is remixed all the same, and it says so", bare?.seed === 1 && /rule of thumb/.test(bare.facts), JSON.stringify(bare ?? await state()));
  await press(" ");
  check("and plays", (await until((s) => !s.paused && s.at > 0.5, 10000)) !== null);
  await picture("without-net");
  poor.closeAllConnections(); poor.close();
} catch (error) { failed++; console.log(`FAILS  ${error.stack}\n${b.log.join("\n")}`); }
await b.close(); server.close();
process.exit(failed ? 1 : 0);
