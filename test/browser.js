// node test/browser.js firefox|chrome [TRACK.mp3]: the page as somebody uses it, from a file to a file.
// It says what holds and what does not, and leaves pictures in out/.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { freemem } from "node:os";
import { serve } from "../serve.js";
import { firefox } from "./firefox.js";
import { loop, song, wavFile } from "./tracks.js";

const [which = "firefox", mp3] = process.argv.slice(2), server = await serve(0), site = `http://localhost:${server.address().port}/`;
let failed = 0;
const check = (what, holds, seen = "") => { if (!holds) failed++; console.log(`${holds ? "holds" : "FAILS"}  ${what}${seen === "" ? "" : `  (${seen})`}  [${(freemem() / 2 ** 30).toFixed(1)} GB free]`); };
// (A machine that has no memory left answers nothing: how much there is, all the while.)
let least = Infinity; setInterval(() => { const free = freemem() / 2 ** 30; if (free < least - 0.5) { least = free; console.log(`  ${free.toFixed(1)} GB free`); } }, 500).unref();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync("out", { recursive: true });

/** The same few things of either browser. */
async function driver() {
  if (which === "firefox") return firefox();
  const { chromium } = await import("playwright-core"), browser = await chromium.launch({ channel: "chrome", args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] });
  const page = await (await browser.newContext({ acceptDownloads: true })).newPage(), log = [];
  page.on("console", (m) => log.push(`${m.type()}: ${m.text()}`)); page.on("pageerror", (e) => log.push(`error: ${e.message}`));
  return {
    log, page, go: (to) => page.goto(to), run: (f, ...args) => page.evaluate(`(${f})(...${JSON.stringify(args)})`), close: () => browser.close(),
    async picture(file, width = 1280, height = 800) { await page.setViewportSize({ width, height }); await wait(300); writeFileSync(file, await page.screenshot()); },
  };
}
const b = await driver();
const give = (name, bytes) => b.run((name, text) => {
  const all = new DataTransfer(), input = document.getElementById("file");
  all.items.add(new File([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], name));
  input.files = all.files; input.dispatchEvent(new Event("change"));
}, name, Buffer.from(bytes).toString("base64"));
/** What the page says of itself. (Firefox now and then never answers a question though the page goes on: then it is asked again. One that stands still answers none.) */
let lost = 0;
const state = async () => {
  for (let tries = 0; tries < 4; tries++) {
    const answer = looked(), said = await Promise.race([answer, wait(15000)]);
    if (said) return said;
    answer.catch(() => {}); lost++;
    console.log(`  no answer for 15 s; asked again; ${await Promise.race([b.run(() => `the page's own clock was never held up for more than ${Math.round(globalThis.gap ?? -1)} ms`), wait(15000).then(() => "and none to that")])}`);
  }
  throw new Error("the page stands still");
};
const looked = () => b.run(() => { const by = (id) => document.getElementById(id), s = by("sound"); return { state: document.body.dataset.state, say: by("say").textContent, facts: by("facts").textContent, take: amenable.shown?.remix.take ?? 0, busy: !!amenable.queue.job, name: amenable.shown?.name ?? "", ready: amenable.queue.songs.filter((x) => x.remix).length, songs: amenable.queue.songs.length, long: s.duration || 0, seconds: amenable.shown?.remix.seconds ?? 0, at: s.currentTime, paused: s.paused, stage: by("stage").textContent, again: by("again").textContent, button: by("play").textContent, same: s.src === by("save").href && s.src !== "" }; });
const until = async (test, ms = 300000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(50)) { const s = await state(); if (test(s)) return s; } return null; };
const click = (id) => b.run((id) => document.getElementById(id).click(), id);
const wav = async ({ l, r }) => Buffer.from(await wavFile([l, r]).arrayBuffer());

try {
  await b.go(site);
  await b.picture(`out/${which}-empty.png`);
  await give("notes.pdf", Buffer.from("%PDF-1.7 no song at all")); 
  check("what is no song is turned away in words", (await until((s) => /neither an MP3 nor a WAV/.test(s.say), 5000))?.state === "empty");

  const round = await wav(loop());
  // The page's own clock, looked at all the while: is it ever held up?
  await b.run(() => { globalThis.gap = 0; let last = performance.now(); setInterval(() => { const t = performance.now(); gap = Math.max(gap, t - last); last = t; }, 10); });
  let t = Date.now();
  await give("round.wav", round);
  check("it says at once that it is at work", (await until((s) => s.state === "working", 1000)) !== null);
  await b.picture(`out/${which}-working.png`);
  const one = await until((s) => s.state === "ready");
  check("a WAV becomes a remix", one?.take === 1 && one.same, JSON.stringify(one ?? await state()));
  console.log(`  a loop of 5 s in ${((Date.now() - t) / 1000).toFixed(1)} s`);
  check("the page is not held up by it", await b.run(() => gap) < 250, `${(await b.run(() => gap)).toFixed(0)} ms`);
  const known = await until((s) => s.long > 0, 5000);
  check("what is played is as long as what was made", known && Math.abs(known.long - known.seconds) < 0.05, `${known?.long} and ${known?.seconds}`);
  await click("play");
  const plays = await until((s) => !s.paused && s.at > 0.3, 8000);
  check("it plays", plays !== null);
  await b.run(() => { const s = document.getElementById("seek"); s.value = 0.5; s.dispatchEvent(new Event("input")); });
  check("it goes where it is told", await until((s) => Math.abs(s.at / s.long - 0.5) < 0.05, 4000));
  await wait(400);
  await b.picture(`out/${which}-ready.png`); await b.picture(`out/${which}-phone.png`, 375, 812);
  check("nothing hangs over the side of a telephone", await b.run(() => document.documentElement.scrollWidth <= innerWidth));

  await click("again");
  const goes = await until((s) => s.busy && /Cancel/.test(s.again), 3000);
  check("the last remix plays on while another is made", goes && !goes.paused);
  const two = await until((s) => s.take === 2 && !s.busy);
  check("another take is another remix, and plays on", two?.same && await until((s) => !s.paused && s.at > 0.1, 5000), two?.facts);
  await click("again"); await wait(300); t = Date.now(); await click("again");
  const kept = await until((s) => !s.busy, 1000);
  check("a take that is called off leaves the last one", kept?.take === 2, `${Date.now() - t} ms`);
  await click("before");
  check("and one can go back", (await until((s) => s.take === 1 && !s.busy)) !== null);

  if (b.page) {
    const [saved] = await Promise.all([b.page.waitForEvent("download"), b.page.click("#save")]), file = readFileSync(await saved.path()), s = await state();
    check("what is saved is a WAV as long as what is heard", file.subarray(0, 4).toString() === "RIFF" && Math.abs((file.length - 44) / 4 / 48000 - s.seconds) < 0.01, `${saved.suggestedFilename()}, ${file.length} bytes`);
  }
  const long = await wav(song()), row = (i, what) => b.run((i, what) => document.querySelectorAll(`#songs li:nth-child(${i}) .${what}`)[0].click(), i, what);
  if ((await state()).paused) await click("play");
  await until((s) => !s.paused && s.at > 0, 4000);
  // (Over and over: it may be done before they are.)
  await b.run(() => { document.getElementById("sound").loop = true; });
  await give("one.wav", round); await give("two.wav", long);
  // (Unpacking what it is given is this test's own work, and holds the page up.)
  await b.run(() => new Promise((done) => setTimeout(() => { globalThis.gap = 0; done(); }, 50)));
  const behind = await until((s) => s.busy && s.songs === 3, 3000);
  check("the song plays on while others are worked on", behind && !behind.paused && behind.name === "round" && behind.same);
  await b.picture(`out/${which}-queue.png`);
  const both = await until((s) => s.ready === 3 && !s.busy);
  check("they are done one after another, and it is still there", both && both.name === "round" && both.take === 1 && /ready/.test(both.say), JSON.stringify(both ?? await state()));
  check("and the page was not held up", await b.run(() => gap) < 250, `${(await b.run(() => gap)).toFixed(0)} ms`);
  await b.run(() => { const s = document.getElementById("sound"); s.loop = false; s.play(); s.currentTime = s.duration - 0.3; });
  check("when it is over the next begins", await until((s) => s.name === "one" && !s.paused && s.at > 0, 6000));
  await row(3, "pick");
  check("a song is heard when it is pressed", await until((s) => s.name === "two" && !s.paused && s.same, 4000));
  await click("again");
  check("a song that was put away is opened again for another take", (await until((s) => s.name === "two" && s.take === 2 && !s.busy))?.same);
  for (let i = 0; i < 3; i++) await b.run(() => (document.querySelector("#songs:not([hidden]) .off") ?? { click() { document.querySelector("#songs .off")?.click(); } }).click());
  check("a page that plays nothing does not offer to pause", (await state()).button === "Play");
  await b.run((text) => {
    const file = (name) => new File([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], name), entry = (name, path) => ({ isFile: true, isDirectory: false, fullPath: path, file: (done) => done(file(name)) });
    let given = false;
    const names = ["10 last.wav", "2 second.wav", "1 first.wav", "cover.jpg"], dir = { isFile: false, isDirectory: true, fullPath: "/The Record", createReader: () => ({ readEntries: (done) => { done(given ? [] : names.map((n) => entry(n, `/The Record/${n}`))); given = true; } }) };
    const drop = new Event("drop", { bubbles: true, cancelable: true });
    drop.dataTransfer = { items: [{ webkitGetAsEntry: () => dir }], files: [] };
    document.dispatchEvent(drop);
  }, round.toString("base64"));
  const album = await until((s) => s.songs === 3, 4000), list = () => b.run(() => ({ title: document.getElementById("title").textContent, names: [...document.querySelectorAll("#songs .song")].map((x) => x.textContent), how: [...document.querySelectorAll("#songs small")].map((x) => x.textContent), zip: document.getElementById("zip").textContent }));
  const seen = await list();
  check("a folder is a record, in its order, and only its songs", album && seen.title === "The Record" && seen.names.join() === "1 first,2 second,10 last", JSON.stringify(seen));
  await row(3, "pick");
  check("a song that is pressed before it is done is heard as soon as it is, before the others", (await until((s) => s.name === "10 last" && !s.paused))?.ready < 3);
  await until((s) => s.ready === 3 && !s.busy);
  await b.picture(`out/${which}-record.png`); await b.picture(`out/${which}-record-phone.png`, 375, 812);
  if (b.page) {
    const [saved] = await Promise.all([b.page.waitForEvent("download"), b.page.click("#zip")]), path = await saved.path(), { execFileSync } = await import("node:child_process");
    check("the record is one archive that others can open", /No errors/.test(execFileSync("unzip", ["-t", path]).toString()) && /03 10 last\.wav/.test(execFileSync("unzip", ["-l", path]).toString()), saved.suggestedFilename());
  }
  await b.run(() => { globalThis.confirm = () => true; }); await click("clear");
  check("songs that are taken off are gone", (await until((s) => s.state === "empty" && s.songs === 0, 2000)) !== null);
  await give("one.wav", long); await until((s) => s.state === "working", 2000); await wait(900); await click("cancel");
  await wait(1500);
  check("what is called off stays off", (await state()).state === "empty");
  await give("one.wav", long);
  check("the net is at work", (await until((s) => /apart/i.test(s.stage))) !== null);
  await wait(1500); await click("cancel"); await wait(500);
  check("it can be called off in the middle of that", (await state()).state === "empty");
  await give("round.wav", round);
  check("and the next song is remixed", (await until((s) => s.state === "ready"))?.take === 1);
  await b.run(() => { globalThis.confirm = () => true; document.getElementById("clear").click(); document.querySelector("#songs .off")?.click(); });
  if (mp3) {
    t = Date.now();
    await give("song.mp3", readFileSync(mp3));
    const made = await until((s) => s.state === "ready" || s.say);
    check("an MP3 becomes a remix", made?.state === "ready" && made.take === 1, JSON.stringify(made));
    console.log(`  a song of a minute in ${((Date.now() - t) / 1000).toFixed(1)} s`);
    await b.picture(`out/${which}-mp3.png`);
  }
  const asked = await b.run(() => performance.getEntriesByType("resource").map((e) => e.name).filter((n) => !n.startsWith(location.origin) && !/^(blob|data):/.test(n)));
  check("it asks nobody for anything", asked.length === 0, asked.join(" "));
  const missed = () => b.log.filter((x) => /not taken apart by the net/.test(x));
  check("the net took every band apart", missed().length === 0, missed().join(" "));
  // The same page where the net cannot be had.
  const poor = await new Promise((done) => { const s = createServer(async (q, a) => { if (q.url.startsWith("/vendor/")) { a.writeHead(404).end(); return; } const r = await fetch(new URL(q.url, site)); a.writeHead(r.status, Object.fromEntries(["content-type", "content-security-policy"].map((h) => [h, r.headers.get(h) ?? "text/plain"]))).end(Buffer.from(await r.arrayBuffer())); }).listen(0, "127.0.0.1", () => done(s)); });
  const clear = b.log.filter((x) => x.startsWith("error"));
  await b.go(`http://localhost:${poor.address().port}/`); await give("round.wav", round);
  check("without the net a song is remixed all the same", (await until((s) => s.state === "ready", 60000))?.take === 1 && missed().length === 1, missed().join(" "));
  poor.closeAllConnections(); poor.close();
  const bad = clear;
  console.log(`  ${lost} answers were lost`);
  check("no error is left in the log", bad.length === 0, bad.join("; ").slice(0, 600));
} catch (error) { failed++; console.log(`FAILS  ${error.stack}\n${b.log.join("\n")}`); }
await b.close(); server.close();
process.exit(failed ? 1 : 0);
