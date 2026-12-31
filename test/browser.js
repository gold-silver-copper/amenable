// node test/browser.js SONG.mp3: the page in a real Firefox, from a file to a playing remix to a saved WAV: once with the net, and once from a server that has no net and sends no
// headers, as any might. Pictures into out/.
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { serve } from "../serve.js";
import { firefox } from "./firefox.js";

const mp3 = readFileSync(process.argv[2]).toString("base64"), root = new URL("..", import.meta.url).pathname;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let wrong = 0;
const check = (ok, what) => { console.log(`${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) wrong++; };
const plain = () => new Promise((done) => { const s = createServer((q, a) => { const path = normalize(new URL(q.url, "http://x").pathname).replace(/^\/+/, "") || "index.html"; try { if (/^(models|vendor)\//.test(path)) throw 0; const body = readFileSync(join(root, path)); a.writeHead(200, { "content-type": { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" }[extname(path)] ?? "application/octet-stream" }); a.end(body); } catch { a.writeHead(404).end(); } }).listen(0, "127.0.0.1", () => done(s)); });

const page = { says: () => document.getElementById("says").textContent, state: () => ({ says: document.getElementById("says").textContent, wrong: document.getElementById("says").classList.contains("wrong"), play: document.getElementById("play").textContent, off: document.getElementById("play").disabled, save: document.getElementById("save").disabled, clock: document.getElementById("clock").textContent, name: document.getElementById("name").textContent, band: document.getElementById("band").textContent, notes: document.getElementById("notes").textContent, wide: document.documentElement.scrollWidth, rows: document.querySelectorAll("#roster li").length }) };
/** Gives files to the page as a hand would. */
const drop = (files) => { const t = new DataTransfer(); for (const [name, data] of files) t.items.add(new File([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], name)); const i = document.getElementById("file"); i.files = t.files; i.dispatchEvent(new Event("change")); };
async function until(fox, test, what, seconds) {
  const end = Date.now() + 1000 * seconds; let s, last = "";
  while (Date.now() < end) { s = await fox.run(page.state); if (s.says.replace(/\d+%/, "") !== last) { last = s.says.replace(/\d+%/, ""); console.log(`     ${((Date.now() - begun) / 1000).toFixed(0)} s: ${s.says}`); } if (test(s)) { check(true, `${what} (${((Date.now() - begun) / 1000).toFixed(0)} s)`); return s; } if (s.wrong && !/^What is wrong/.test(what)) break; await wait(400); }
  check(false, `${what}: ${JSON.stringify({ ...s, notes: undefined })}`); return s;
}
const seconds = (clock) => { const m = /^(\d+):(\d+)/.exec(clock); return m ? 60 * m[1] + Number(m[2]) : -1; };
let begun = Date.now();

async function goes(name, server, net) {
  const fox = await firefox(), url = `http://127.0.0.1:${server.address().port}/`;
  begun = Date.now(); console.log(`== ${name}`);
  try {
    await fox.viewport(1280, 860); await fox.go(url); await fox.picture(`out/${name} 0 door.png`, 1280, 860);
    await fox.run(() => { window.saved = []; const make = URL.createObjectURL; URL.createObjectURL = (b) => { window.saved.push(b); return make(b); }; HTMLAnchorElement.prototype.click = function () { window.savedAs = this.download; }; });
    check((await fox.run(() => crossOriginIsolated)) === net, `the page is ${net ? "" : "not "}isolated`);
    await fox.run(drop, [["notes.txt.mp3", btoa("this is no song at all, only words")]]);
    const bad = await until(fox, (s) => s.wrong, "What is wrong is said in words", 30); console.log(`     "${bad.says}"`);
    await fox.run(drop, [["a made up song.mp3", mp3]]);
    const first = await until(fox, (s) => s.play === "pause" && seconds(s.clock) >= 2, "it plays by itself", 600);
    await wait(3000);
    const later = await fox.run(page.state); check(seconds(later.clock) > seconds(first.clock), `it goes on: ${first.clock}, ${later.clock}`);
    check(net ? !/singer guessed/.test(later.notes) : /singer guessed/.test(later.notes), net ? "the net told who sings" : "without the net who sings is guessed");
    await fox.picture(`out/${name} 1 plays.png`, 1280, 860);
    const whole = await until(fox, (s) => !s.save, "all of it is there", 240);
    await fox.run(() => document.getElementById("save").click());
    const wav = await fox.run(async () => { const b = window.saved.at(-1), v = new DataView(await b.arrayBuffer()); let peak = 0; for (let i = 44; i < v.byteLength; i += 2) peak = Math.max(peak, Math.abs(v.getInt16(i, true))); return { as: window.savedAs, size: v.byteLength, riff: v.getUint32(0) === 0x52494646, rate: v.getUint32(24, true), peak }; });
    check(wav.riff && wav.rate === 48000 && wav.size > 60 * 192000 && wav.peak > 8000 && wav.peak < 32767, `a WAV is saved: ${JSON.stringify(wav)}`);
    await fox.run(() => { const s = document.getElementById("seek"); s.value = 30; s.dispatchEvent(new Event("input")); }); await wait(1500);
    check(seconds((await fox.run(page.state)).clock) >= 30, "it goes where one points");
    // Another player on a seat; then without one.
    const swap = await fox.run(() => { const s = document.querySelector('#roster select[data-seat="low"], #roster select'), to = [...s.options].find((o) => !o.selected).value; s.value = to; s.dispatchEvent(new Event("change")); return [s.dataset.seat, to]; });
    const swapped = await until(fox, (s) => s.notes.includes(`: ${swap[1]}`) && !s.save, `${swap[1]} sits down (${swap[0]})`, 240);
    check(seconds(swapped.clock) >= 30, `and it went on where it was: ${swapped.clock}`);
    await fox.run((seat) => document.querySelector(`#roster button[data-seat="${seat}"]`).click(), swap[0]);
    await until(fox, (s) => !s.notes.includes(`: ${swap[1]}`) && !s.save, "and is silent", 240);
    await fox.run(() => document.getElementById("next").click());
    const other = await until(fox, (s) => s.band !== whole.band && s.play === "pause", "another band", 120);
    check(other.notes.split("\n")[0] !== whole.notes.split("\n")[0], `it is another: ${other.band}`);
    await fox.run(() => document.getElementById("stop").click()); await wait(1500);
    check(/^Stopped/.test((await fox.run(page.state)).says), "it stops when asked");
    await fox.run(() => dispatchEvent(new KeyboardEvent("keydown", { key: "n" }))); await until(fox, (s) => !s.save, "a key brings the next", 240);
    // Two at once; and if there is a net, nobody has to wait for it.
    await fox.run(drop, [["one.mp3", mp3], ["two.mp3", mp3]]);
    if (net) { for (let i = 0; i < 60 && (await fox.run(() => document.getElementById("skip").hidden)); i++) await wait(250); await wait(1500); await fox.run(() => document.getElementById("skip").click()); }
    const two = await until(fox, (s) => s.play === "pause" && /singer guessed/.test(s.notes) && !s.save, "one of two songs plays without waiting for the net", 240);
    check(await fox.run(() => document.querySelectorAll("#songs button").length === 4 && document.querySelector('#songs [aria-current="true"]').textContent === "one"), "both are there"); void two;
    await fox.run(() => { const s = document.getElementById("seek"); s.value = Number(s.max) - 1.5; s.dispatchEvent(new Event("input")); });
    await until(fox, () => true, "it comes to its end", 5);
    let went = false; for (let i = 0; i < 40 && !went; i++) { await wait(250); went = await fox.run(() => document.querySelector('#songs [aria-current="true"]').textContent === "two"); }
    check(went, "after one the other");
    if (net) { for (let i = 0; i < 60 && (await fox.run(() => document.getElementById("skip").hidden)); i++) await wait(250); await fox.run(() => document.getElementById("skip").click()); }
    await until(fox, (s) => s.play === "pause" && !s.save, "and it plays too", 240);
    await fox.viewport(375, 740); await wait(600);
    const small = await fox.run(page.state); check(small.wide <= 375, `at 375 wide nothing hangs over: ${small.wide}`);
    const reach = await fox.run(() => [...document.querySelectorAll("button, select, summary, input")].filter((x) => x.offsetParent && x.getBoundingClientRect().width > 0 && (x.getBoundingClientRect().right > 376 || x.getBoundingClientRect().left < -1)).map((x) => x.id || x.textContent.slice(0, 20)));
    check(!reach.length, `and all can be reached: ${reach}`);
    await fox.picture(`out/${name} 2 small.png`, 375, 740);
  } catch (e) { check(false, `${name}: ${e.message}`); }
  const errors = fox.log.filter((x) => /^error/.test(x)); check(!errors.length, `nothing went wrong unsaid ${errors.slice(0, 3)}`);
  await fox.close(); server.close(); server.closeAllConnections?.();
}
mkdirSync("out", { recursive: true });
await goes("without the net", await plain(), false);
await goes("with the net", await serve(0), true);
writeFileSync("out/page.txt", `${wrong} wrong\n`);
process.exit(wrong ? 1 : 0);
