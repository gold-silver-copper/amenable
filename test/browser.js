// node test/browser.js TRACK.mp3: the page in a real Firefox, from a file to a remix that plays, that somebody types into, and that is saved; with the net and without it.
import { mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { serve } from "../serve.js";
import { firefox } from "./firefox.js";
import { song, wavFile } from "./tracks.js";

const [mp3] = process.argv.slice(2), server = await serve(0), site = `http://localhost:${server.address().port}/`, wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (what, holds, seen = "") => { if (!holds) failed++; console.log(`${holds ? "holds" : "FAILS"}  ${what}${seen === "" ? "" : `  (${seen})`}`); return holds; };
mkdirSync("out", { recursive: true });
const f = await firefox();
const state = () => f.run(() => {
  const { host, at, typed, songs } = globalThis.ghost ?? {}, by = (id) => document.getElementById(id);
  return { ...host?.status, page: document.body.dataset.state, now: host?.now?.id ?? 0, score: !!at?.score, k: at?.shown, seed: at?.seed, title: by("title").textContent, songs: songs?.length, how: at?.song?.how, log: [...document.querySelectorAll("#log li:not([hidden])")].map((li) => li.lastChild.lastChild.textContent), slip: document.body.classList.contains("slip") ? by("git").textContent : "", why: by("why").textContent, wrong: by("wrong").textContent, typing: !!typed && !typed.hidden, label: by("play").textContent, cost: host?.cost, stage: document.querySelector("#work [data-now]")?.dataset.stage, saved: globalThis.ghost?.saved, code: at?.commits?.[Math.max(0, at.shown)]?.text ?? "" };
});
const until = async (test, ms = 15000) => { let s; for (const end = Date.now() + ms; Date.now() < end; await wait(80)) { s = await state(); if (test(s)) return s; } console.log(`  waited ${ms / 1000} s in vain; it stands at ${JSON.stringify({ ...s, code: s.code.length })}`); return null; };
const press = (id) => f.run((id) => document.getElementById(id).click(), id);
const give = (...files) => f.run((files) => { const all = new DataTransfer(), input = document.getElementById("file"); for (const [name, text] of files) all.items.add(new File([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], name)); input.files = all.files; input.dispatchEvent(new Event("change")); }, files.map(([name, bytes]) => [name, Buffer.from(bytes).toString("base64")]));
const type = (from, to) => f.run((a, b) => { const c = globalThis.ghost.typed; if (!c.value.includes(a)) throw new Error(`no ${a} in\n${c.value}`); c.value = c.value.replace(a, () => b); c.dispatchEvent(new Event("input", { bubbles: true })); }, from, to);
const wavOf = async ({ l, r }) => Buffer.from(await wavFile([l, r]).arrayBuffer()), sizes = [[375, 740], [768, 900], [1280, 800]];

try {
  await f.go(site);
  await until((s) => s.page === "empty");
  await f.picture("out/empty.png"); await f.picture("out/empty-phone.png", 375, 740);
  await give(["notes.pdf", Buffer.from("%PDF-1.7 no song at all")]);
  check("what is no song is turned away in plain words", await until((s) => /neither an MP3 nor a WAV/.test(s.wrong) && s.page === "empty", 5000));
  await give(["nothing.wav", await wavOf({ l: new Float32Array(96000), r: new Float32Array(96000) })]);
  check("and so is silence", await until((s) => /silent/.test(s.wrong) && s.page === "empty", 20000));

  // ---- With the net ----
  const track = await wavOf(song({ bpm: 128, bars: 16 }));
  let t = Date.now();
  await give(["a small song.wav", track]);
  check("it says at once that it is at work", await until((s) => s.page === "working", 2000));
  await until((s) => s.stage === "apart", 30000); await wait(300); await f.picture("out/working.png");
  const made = await until((s) => s.page === "ready" && s.log.length > 10, 400000);
  check("a song becomes a program, by the net", made?.how === "net", `${((Date.now() - t) / 1000).toFixed(0)} s, ${made?.log.length} commits, "${made?.title}"`);
  t = Date.now(); await press("run");
  const plays = await until((s) => s.now && s.frame > 0, 40000);
  check("it plays after a click", plays, `${Date.now() - t} ms`);
  const later = await until((s) => s.frame > plays.frame + 5 * 48000 && s.peak > 0.01, 20000);
  check("it goes on, and it sounds", later && later.lost === 0, `peak ${later?.peak?.toFixed(2)}, ${later?.lost} frames lost, ${((later?.cost ?? 0) / 10).toFixed(0)}% of a core`);
  await f.picture("out/playing.png");
  await f.run(() => { const { at } = globalThis.ghost, k = at.score.sections.findIndex((s) => s.heat >= 0.99); document.querySelectorAll("#log button")[k].click(); });
  const hot = await until((s) => s.now > later.now && s.frame > 0 && s.peak > 0.2, 30000); await wait(2500);
  check("a commit is gone to", hot);
  const lit = await f.run(async () => { const { paper, at, host } = globalThis.ghost; let most = 0; for (let i = 0; i < 40; i++) { most = Math.max(most, at.heard.at(host.frame).filter((x) => paper.mark(at.shown, x.a)).length); await new Promise((r) => setTimeout(r, 40)); } return most; });
  check("what sounds is lit where it is written", lit > 1, `${lit} at once`);
  for (const [w, h] of sizes) {
    await f.picture(`out/drop-${w}.png`, w, h);
    const seen = await f.run(() => ({ wide: document.documentElement.scrollWidth, out: [...document.querySelectorAll("button, #seek, #why")].filter((x) => { const b = x.getBoundingClientRect(); return b.width && !x.closest("ol") && !x.closest("nav") && getComputedStyle(x).visibility !== "hidden" && (b.left < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1); }).map((x) => x.id) }));
    check(`nothing hangs over the edge at ${w}`, seen.wide <= w && !seen.out.length, JSON.stringify(seen));
  }
  const p = await state(); await press("play"); await wait(600); const still = await state(); await wait(700);
  check("it is paused", (await state()).frame === still.frame && still.label === "play", `${p.label}, then ${still.label}`);
  await press("play"); check("and goes on", await until((s) => s.frame > still.frame + 24000, 5000));
  await f.run(() => { const s = document.getElementById("seek"); s.value = s.max * 0.4; s.dispatchEvent(new Event("input")); s.dispatchEvent(new Event("change")); });
  const far = await f.run(() => Number(document.getElementById("seek").max) * 0.4), went = await until((s) => Math.abs(s.frame - far) < 5 * 48000 && s.now > hot.now, 20000);
  check("it goes where the line is pressed", went, `${(went?.frame / 48000).toFixed(1)} s of ${(far / 48000).toFixed(1)}`);
  // The page held up: the sound is not.
  await f.run(async () => { for (let i = 0; i < 12; i++) { const go = performance.now() + 400; while (performance.now() < go); await new Promise((r) => setTimeout(r, 40)); } });
  const stuck = await state(); check("no sound is lost while the page is stuck", stuck.lost === went.lost, `${stuck.lost - went.lost} frames`);

  // ---- Somebody's hand ----
  await f.run(() => { globalThis.ghost.enter(); });
  const holds = await until((s) => s.typing && s.now > went.now, 20000);
  check("the ghost waits as soon as somebody puts his hand in, and the music goes on", holds && holds.lost === stuck.lost && holds.log.length < made.log.length);
  await wait(1200);
  const before = await state(); t = Date.now();
  await type("const bpm = ", "const own = 1\nconst bpm = ");
  await type("const own = 1", 'const own = bell("dark").play([[5, 1], [8, 1]])');
  const mine = await until((s) => s.now > before.now && s.log.at(-1)?.startsWith("you: "), 20000);
  check("what he types is heard from a bar on, and stands in the log", mine && mine.lost === before.lost, `${Date.now() - t} ms; ${mine?.log.at(-1)}`);
  await f.picture("out/hand.png"); await f.picture("out/hand-phone.png", 375, 740); check("on a telephone the code is there while one types", await f.run(() => document.getElementById("sheet").getBoundingClientRect().height) > 300); await f.picture("out/hand.png");
  const bad = async (what, from, to, says, ms = 10000) => { const a = await state(); await type(from, to); const b = await until((s) => s.slip, ms); await wait(700); const c = await state(); check(what, b && says.test(b.slip) && c.now === a.now && c.lost === a.lost && c.frame > a.frame, b?.slip ?? "nothing said"); await type(to, from); await wait(1000); check("       and mended nothing is wrong", !(await state()).slip); };
  const own = 'const own = bell("dark").play([[5, 1], [8, 1]])';
  await bad("a slip is told in a line, with its row, and the music goes on", own, 'const own = bell("dark".play([[5, 1]])', /^row \d+: /);
  await bad("so is a tape that is not there", own, 'const own = tape("trombone").play(run(1, 8))', /no "trombone" on the tape/);
  await bad("a loop without an end is ended", own, "const own = 1; for (;;);", /never finished/, 14000);
  await bad("a text cannot reach out", own, `const own = 1; { const r = new XMLHttpRequest(); r.open("GET", "${site}index.html", false); r.send(); }`, /./);
  await bad("nor see the page, or where it is from", own, 'const own = 1; { throw new Error(typeof document + " " + self.origin); }', /undefined null/);
  await f.run(() => { const m = document.getElementById("mine"); m.value = "a bell, because i can"; m.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
  check("he may say why", await until((s) => s.log.at(-1) === "a bell, because i can", 6000));

  // ---- What stands there is saved ----
  t = Date.now(); await press("save");
  const saved = await until((s) => s.saved, 200000), file = saved && await f.run(async () => { const { at, saved } = globalThis.ghost, b = await saved.blob.arrayBuffer(); return { frames: at.score.frames, name: saved.name, bytes: saved.bytes, own: b?.byteLength ?? 0, peak: b ? new Int16Array(b, 44).reduce((m, x) => Math.max(m, Math.abs(x)), 0) : 0 }; });
  check("what stands there is saved, as long as it is heard, with his bell in it", saved && saved.saved.bytes === 44 + 4 * file.frames && file.peak > 6000, `${((Date.now() - t) / 1000).toFixed(0)} s, ${JSON.stringify(file)}`);
  const last = await state(); await f.run(() => { globalThis.ghost.release(); });
  check("he gives it back, and the ghost goes on where he was", await until((s) => !s.typing && s.now > last.now && s.log.includes('revert "a bell, because i can"'), 20000));

  // ---- Another, and other songs ----
  const one = await state(); await press("again");
  const two = await until((s) => s.seed === one.seed + 1 && s.now > one.now && s.frame > 0 && s.frame < 48000 * 20, 40000);
  check("another remix is another program", two && two.title !== one.title && two.log.filter((x) => made.log.includes(x)).length < two.log.length / 2, `"${two?.title}"`);
  await f.picture("out/another.png");
  await give(["one.wav", track], ["two.mp3", mp3 ? readFileSync(mp3) : track]);
  check("more songs wait their turn, and it plays on", await until((s) => s.songs === 3 && s.page === "ready", 3000));
  await f.run(() => { document.querySelectorAll("#songs span")[2].firstChild.click(); });
  await until((s) => s.stage === "apart", 40000); await wait(500); await press("hurry"); t = Date.now();
  const hurried = await until((s) => s.page === "ready" && s.how === "ear", 90000);
  check("an MP3 is read, and who will not wait for the net gets a guess", hurried, `${((Date.now() - t) / 1000).toFixed(0)} s`);
  await f.run(() => { document.querySelectorAll("#songs span")[1].firstChild.click(); }); await until((s) => s.page === "working", 5000); await wait(1200); t = Date.now(); await press("cancel");
  check("what is called off stops at once, and one is back at what one heard", await until((s) => s.page === "ready" && s.songs === 2, 1500), `${Date.now() - t} ms`);
  const asked = await f.run(() => performance.getEntriesByType("resource").map((e) => e.name).filter((n) => !n.startsWith(location.origin) && !/^(blob|data):/.test(n)));
  check("it asks nobody for anything", !asked.length, asked.join(" "));

  // ---- Without the net, and shut off from nobody ----
  const poor = await new Promise((done) => { const s = createServer(async (q, a) => { if (q.url.startsWith("/vendor/") || q.url.startsWith("/models/")) { a.writeHead(404).end(); return; } const r = await fetch(new URL(q.url, site)); a.writeHead(r.status, Object.fromEntries(["content-type", "content-security-policy"].map((h) => [h, r.headers.get(h) ?? "text/plain"]))).end(Buffer.from(await r.arrayBuffer())); }).listen(0, "127.0.0.1", () => done(s)); });
  await f.go(`http://localhost:${poor.address().port}/`); await until((s) => s.page === "empty");
  check("(this one is not shut off from others)", await f.run(() => !globalThis.crossOriginIsolated));
  await give(["poor.wav", track]);
  const guess = await until((s) => s.page === "ready" && s.how === "ear", 120000); check("without the net a song becomes a remix all the same", guess);
  await press("run"); check("       and plays", await until((s) => s.now && s.frame > 3 * 48000 && s.peak > 0.01, 40000));
  await press("save"); check("       and is saved", await until((s) => s.saved?.bytes > 1e6, 200000));
  poor.closeAllConnections(); poor.close();
  const errors = f.log.filter((l) => l.startsWith("error") && !/Content-Security|NetworkError|XMLHttpRequest|404/.test(l));
  check("the page has nothing to complain of", !errors.length, errors.slice(0, 4).join(" | "));
} catch (e) { failed++; console.log(`FAILS  ${e.stack}`); console.log(f.log.slice(-8).join("\n")); }
await f.close(); server.close();
process.exit(failed ? 1 : 0);
