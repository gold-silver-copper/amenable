// node test/browser.js [net]: the page as somebody uses it, in a real Firefox, from a file to a file. It says what holds and what does not, and leaves pictures in out/.
// With `net` it waits until the voice has been told from the band; without it, the page is served as if there were no net to be had.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { serve } from "../serve.js";
import { firefox } from "./firefox.js";
import { song, tone, wavFile } from "./tracks.js";

const net = process.argv.includes("net"), mp3 = process.argv.find((a) => a.endsWith(".mp3")), server = await serve(0), own = `http://localhost:${server.address().port}/`;
let failed = 0;
const check = (what, holds, seen = "") => { if (!holds) failed++; console.log(`${holds ? "holds" : "FAILS"}  ${what}${seen === "" ? "" : `  (${seen})`}`); return holds; }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync("out", { recursive: true });
/** The same page from somebody who has no net, and does not shut it off from others: so it has one processor and no shared memory. */
const poor = net ? null : await new Promise((done) => { const s = createServer(async (q, a) => { if (/^\/(vendor|models)\//.test(q.url)) { a.writeHead(404).end(); return; } const r = await fetch(new URL(q.url, own)); a.writeHead(r.status, { "content-type": r.headers.get("content-type") ?? "text/plain" }).end(Buffer.from(await r.arrayBuffer())); }).listen(0, "127.0.0.1", () => done(s)); });
const site = net ? own : `http://localhost:${poor.address().port}/`, b = await firefox();
const give = (...files) => b.run((files) => { const all = new DataTransfer(), input = document.getElementById("file"); for (const [name, text] of files) all.items.add(new File([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], name)); input.files = all.files; input.dispatchEvent(new Event("change")); }, files.map(([name, bytes]) => [name, Buffer.from(bytes).toString("base64")]));
const state = () => b.run(() => { const by = (id) => document.getElementById(id); return { state: document.body.dataset.state, says: by("says").textContent, note: by("note").textContent, facts: by("facts").textContent, time: by("time").textContent, name: by("name").textContent, bars: live.bars.length, at: live.heard.heard, have: live.heard.have ?? 0, gaps: live.heard.gaps, lost: live.heard.lost, ready: live.ready, over: live.over, knows: live.facts.knows ?? 0, net: live.facts.net, sings: live.facts.sings, first: live.first, cost: live.cost, seed: live.seed, answers: live.answers, saved: live.saved?.name ?? null, playing: by("play").textContent === "Pause", heat: live.bars.length ? live.bars.findLast((x) => x.f <= live.heard.heard)?.heat : null, scene: live.bars.findLast((x) => x.f <= live.heard.heard)?.scene, frames: live.frames }; });
const until = async (test, ms = 60000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(60)) { const s = await state(); if (test(s)) return s; } return null; };
const click = (sel) => b.run((sel) => document.querySelector(sel).click(), sel), wav = async ({ l, r }) => Buffer.from(await wavFile([l, r]).arrayBuffer());
const key = (type, key) => b.run((type, key) => { dispatchEvent(new KeyboardEvent(type, { key, bubbles: true })); }, type, key);

try {
  await b.go(site); await wait(400); await b.picture("out/empty.png"); await b.picture("out/empty-phone.png", 375, 812); await b.viewport(1280, 800);
  await give(["notes.pdf", Buffer.from("%PDF-1.7 no song at all")]);
  check("what is no song is turned away in words", (await until((s) => /neither an MP3 nor a WAV/.test(s.note), 5000))?.state === "empty");
  await give(["scrap.wav", await wav(tone(0.4))]);
  check("so is what is too short", (await until((s) => /too short/.test(s.note), 8000))?.state === "empty", (await state()).note);
  const whole = await wav(song({ bars: 48 }));
  await b.run(() => { globalThis.gap = 0; let last = performance.now(); setInterval(() => { const t = performance.now(); gap = Math.max(gap, t - last); last = t; }, 10); });
  let t = Date.now();
  await give(["A song.wav", whole]);
  const heard = await until((s) => s.first !== null, 60000);
  check("a WAV is played as breakcore, by itself", heard?.playing && heard.state === "plays", `first sound ${((heard?.first ?? 0) / 1000).toFixed(2)} s after it was given; ${heard?.facts}`);
  await b.picture("out/playing.png");
  // The page is held up on purpose, for a second and a half: the sound does not care.
  const before = await state(); await b.run(() => { const till = performance.now() + 1500; while (performance.now() < till); }); await wait(300);
  const after = await state(); check("a page that is stuck does not stop the sound", after.at - before.at > 1.3 * 48000 && after.gaps === before.gaps, `${((after.at - before.at) / 48000).toFixed(2)} s played, ${after.gaps} gaps`);
  check("it learns the song while it plays", (await until((s) => s.knows >= 2, 30000)) !== null, (await state()).facts);
  for (const [what, sel] of [["drop", "[data-push=drop]"], ["heavier", "[data-push=heavier]"], ["stranger", "[data-push=stranger]"], ["sing", "[data-push=sing]"], ["hook", "[data-push=hook]"]]) {
    const n = (await state()).answers.length; await wait(900); await click(sel); const s = await until((s) => s.answers.length > n, 4000), a = s?.answers.at(-1);
    check(`${what} is answered on the next beat`, a?.answered === what && a.after < 0.75, `${a?.after.toFixed(2)} s of music later, thought of in ${a?.took.toFixed(0)} ms`);
    if (what === "drop") { await wait(1800); await b.picture("out/dropped.png"); }
  }
  await key("keydown", "t"); await wait(2500); const torn = await state(); await b.picture("out/torn.png"); await key("keyup", "t"); const whole_ = await until((s) => s.answers.at(-1)?.answered === "whole", 3000);
  check("held it tears, let go it is whole", torn.answers.at(-1)?.answered === "tear" && whole_ !== null, torn.says);
  await b.run(() => { const s = document.getElementById("skin"), send = (type, x, y) => s.dispatchEvent(Object.assign(new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y, button: 0, bubbles: true }))); s.setPointerCapture = () => {}; send("pointerdown", 500, 200); send("pointermove", 560, 150); send("pointerup", 640, 90); });
  check("a throw on the skin drops it", (await until((s) => s.answers.at(-1)?.answered === "drop", 3000)) !== null);
  await b.run(async () => { const s = document.getElementById("skin"), send = (type, x, y) => s.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y, button: 0, bubbles: true })); send("pointerdown", 500, 200); send("pointermove", 500, 220); await new Promise((r) => setTimeout(r, 360)); send("pointermove", 500, 280); await new Promise((r) => setTimeout(r, 2500)); send("pointerup", 500, 280); });
  await until((s) => s.answers.at(-1)?.answered === "breathed", 4000); const breath = (await state()).answers.slice(-2).map((a) => a.answered); check("a pull lets it breathe, for as long", breath.join() === "breathe,breathed", breath.join());
  const mid = await state(); check("nothing was missing in all this", mid.gaps === 0, `${mid.gaps} gaps, ${mid.lost} frames; ${mid.cost?.toFixed(0)} ms of work for a second of music; ${(mid.have / 48000).toFixed(1)} s in hand`);

  await click("#play"); await wait(300); const p1 = await state(); await wait(500); const p2 = await state(); check("it can be stopped, and stands", !p2.playing && p1.at === p2.at); await click("#play"); check("and goes on", (await until((s) => s.playing && s.at > p2.at, 3000)) !== null);
  const bars = (await state()).bars; await b.run(() => { const s = document.getElementById("seek"); s.value = 0; s.dispatchEvent(new Event("input")); });
  check("one can go back to the beginning", (await until((s) => s.at < 3 * 48000 && s.at > 0, 3000)) !== null && (await state()).bars >= bars);
  await wait(2500); await click("#branch"); check("and go on from there otherwise", (await until((s) => s.bars < bars && s.at > 48000, 5000)) !== null);

  if (net) { t = Date.now(); const s = await until((s) => s.knows === 3 || (s.net === null && s.knows === 2), 25 * 60000); check("the net tells the voice from the band while it plays", s?.knows === 3, `${((Date.now() - t) / 1000).toFixed(0)} s more; ${s?.note}; gaps ${s?.gaps}`); await wait(6000); check("and it goes on playing", (await state()).ready); await b.picture("out/net.png"); }
  else check("without the net it says so, and plays on", (await until((s) => /as one piece/.test(s.note) || s.net === null, 20000)) !== null, (await state()).note);

  t = Date.now(); await click("#save"); await wait(300); await b.picture("out/saving.png");
  const saved = await until((s) => s.saved, 120000), file = saved && await b.run(async () => { const x = new DataView(await live.saved.blob.arrayBuffer()); let top = 0; for (let i = 44; i < x.byteLength; i += 2) top = Math.max(top, Math.abs(x.getInt16(i, true))); return { head: String.fromCharCode(...new Uint8Array(x.buffer, 0, 4)), seconds: (x.byteLength - 44) / 4 / 48000, top: top / 32768, name: live.saved.name }; });
  check("it is saved as a WAV, whole", file?.head === "RIFF" && file.seconds > 40 && file.top > 0.3 && file.top < 1, `${JSON.stringify(file)}, in ${((Date.now() - t) / 1000).toFixed(1)} s`);
  await click("#another"); const two = await until((s) => s.seed === 2 && s.ready && s.at > 48000, 15000); check("another performance begins", two?.playing === true, two?.says);
  await b.picture("out/phone.png", 375, 812); check("nothing hangs over the side of a telephone", await b.run(() => document.documentElement.scrollWidth <= innerWidth)); await b.viewport(1280, 800);

  // Two at once, and the second is called for while the first is still being looked at.
  await give(["one.wav", whole], ["two.wav", await wav(song({ bpm: 88, bars: 16 }))]); await wait(500); await b.run(() => { [...document.querySelectorAll("#songs button")].at(-2).click(); [...document.querySelectorAll("#songs button")].at(-1).click(); });
  check("a song that is no longer wanted is let go", (await until((s) => s.name === "two" && s.ready && s.playing, 30000)) !== null, (await state()).facts);
  await click("#away"); await wait(400); const gone = await state(); await wait(1500); const still = await state(); check("a song that is put away is quiet, and all work on it stops", gone.state === "empty" && gone.at === still.at && still.bars === 0);
  await give(["one.wav", whole]); await wait(120); await click("#away"); await wait(2500); check("it can be put away in the middle of listening to it", (await state()).state === "empty" && !(await state()).ready);
  if (mp3) { await give(["song.mp3", readFileSync(mp3)]); const s = await until((s) => s.name === "song" && s.first !== null && s.ready, 60000); check("an MP3 is played", s?.playing === true, `first sound after ${((s?.first ?? 0) / 1000).toFixed(2)} s`); }
  const asked = await b.run(() => performance.getEntriesByType("resource").map((e) => e.name).filter((n) => !n.startsWith(location.origin) && !/^(blob|data):/.test(n))); check("it asks nobody for anything", asked.length === 0, asked.join(" "));
  const bad = b.log.filter((x) => x.startsWith("error")); check("no error is in the log", bad.length === 0, bad.join("; ").slice(0, 700));
  const last = await state(); console.log(`  in the end: ${last.gaps} gaps, ${last.lost} frames lost, ${last.cost?.toFixed(0)} ms a second; the page was held up for ${(await b.run(() => gap)).toFixed(0)} ms at the most (1500 of them on purpose)`);
} catch (error) { failed++; console.log(`FAILS  ${error.stack}\n${b.log.join("\n")}`); }
writeFileSync("out/log.txt", b.log.join("\n"));
await b.close(); server.close(); poor?.closeAllConnections(); poor?.close();
process.exit(failed ? 1 : 0);
