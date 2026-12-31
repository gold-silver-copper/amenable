// node test/browser.js [SONG.mp3]: the page as somebody uses it in a Firefox, from a file to a saved WAV: with the net, without it, and without a page shut off from others. It says what holds, and leaves pictures in out/.
import { mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { serve } from "../serve.js";
import { firefox } from "./firefox.js";
import { only, song, wavFile } from "./tracks.js";

const [mp3] = process.argv.slice(2), server = await serve(0), site = `http://localhost:${server.address().port}/`, wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0; const check = (what, holds, seen = "") => { if (!holds) failed++; console.log(`${holds ? "holds" : "FAILS"}  ${what}${seen === "" ? "" : `  (${seen})`}`); };
mkdirSync("out", { recursive: true });
const b = await firefox();
const give = (...files) => b.run((files) => { const all = new DataTransfer(), input = document.getElementById("file"); for (const [name, text] of files) all.items.add(new File([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], name)); input.files = all.files; input.dispatchEvent(new Event("change")); }, files.map(([n, x]) => [n, Buffer.from(x).toString("base64")]));
const state = () => b.run(() => ({ ...breed.state, say: document.getElementById("say").textContent, stage: document.getElementById("stage").textContent, doing: document.getElementById("doing").textContent, facts: document.getElementById("facts").textContent, pups: document.querySelectorAll(".pup[data-id]").length, paused: document.getElementById("sound").paused, now: document.getElementById("sound").currentTime }));
const until = async (test, ms = 240000) => { for (const end = Date.now() + ms; Date.now() < end; await wait(100)) { const s = await state(); if (test(s)) return s; } return null; };
const click = (q) => b.run((q) => { const e = document.querySelector(q); if (!e || e.disabled) throw new Error(`cannot press ${q}`); e.click(); }, q), key = (k) => b.run((k) => { document.activeElement?.blur(); document.body.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true })); }, k);
const wav = async ({ l, r }) => Buffer.from(await wavFile([l, r]).arrayBuffer()), since = (t) => `${((Date.now() - t) / 1000).toFixed(1)} s`;

try {
  await b.go(site); await b.picture("out/empty.png"); await b.picture("out/empty-phone.png", 375, 812); await b.viewport(1280, 900);
  await give(["notes.pdf", "%PDF-1.7 no song at all"]); check("what is no song is turned away in words", (await until((s) => /neither an MP3 nor a WAV/.test(s.say), 5000))?.state === "empty");
  await give(["still.wav", await wav(only(5, () => 0))]); check("and so is silence", !!(await until((s) => /nothing to be heard/.test(s.say), 8000)));
  const one = await wav(song({ bpm: 118, bars: 40 })); let t = Date.now();
  await b.run(() => { globalThis.gap = 0; let last = performance.now(); setInterval(() => { const n = performance.now(); gap = Math.max(gap, n - last); last = n; }, 10); });
  await give(["one.wav", one], ["two.wav", await wav(song({ bpm: 92, bars: 16 }))]); await b.run(() => { gap = 0; }); check("it says at once that it is at work", !!(await until((s) => s.state === "working", 2000))); await b.picture("out/working.png");
  const first = await until((s) => s.pups >= 1 && s.litter.length >= 1); check("the first remix of a litter is there", !!first, `${since(t)}; ${JSON.stringify(first ?? await state()).slice(0, 300)}`);
  check("and sounds by itself", !!(await until((s) => s.on, 4000)));
  const four = await until((s) => s.litter.length === 4 && s.job === null); check("four are there", !!four, `${since(t)}, ${four?.facts}`);
  const a0 = await state(); await wait(600); const a1 = await state(); check("they go round", a1.at !== a0.at && a1.long > 7 && a1.long < 17, `${a0.at.toFixed(2)} ${a1.at.toFixed(2)} of ${a1.long.toFixed(2)}`);
  await key("2"); const two = await state(); check("a key goes to another, at the same place in the bar", two.heard === two.litter[1] && two.on);
  await b.picture("out/litter.png", 1280, 1100); await b.picture("out/litter-phone.png", 375, 812); check("nothing hangs over the side of a telephone", await b.run(() => document.documentElement.scrollWidth <= innerWidth), await b.run(() => document.documentElement.scrollWidth)); await b.viewport(1280, 900);
  await key("f"); await key("3"); await key("x"); await click("#locks input[value=drums]"); await key("Enter");
  const next = await until((s) => s.litters === 2 && s.litter.length === 4 && s.job === null); check("the next litter comes of who was kept", next && next.taste.length > 20, JSON.stringify(next ?? await state()).slice(0, 400));
  const parents = await b.run(() => [...document.querySelectorAll(".pup .hear small")].map((x) => x.textContent)); check("and says so", parents.filter((x) => /From number 2/.test(x)).length >= 3, parents.join(" | ")); await b.picture("out/family.png", 1280, 1400);
  // (Nobody looks at the pictures while this runs: so what an eye would stumble over is measured, at the size of a desk and of a telephone.)
  for (const [w, h] of [[1280, 900], [375, 812]]) { await b.viewport(w, h); await wait(300); const seen = await b.run(() => {
    const shown = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden"; }, all = [...document.querySelectorAll("button, a, .button, h1, h2, p, small, b, label, legend")].filter((e) => shown(e) && e.textContent.trim()), wrong = [];
    const light = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map((x) => { x /= 255; return x < 0.04 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }, behind = (e) => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (!/, 0\)$|transparent/.test(c)) return c; } return "rgb(255, 255, 255)"; };
    for (const e of all) { const r = e.getBoundingClientRect(), name = `${e.tagName} "${e.textContent.trim().slice(0, 24)}"`; if (!e.closest("#songs, #tree") && (r.left < -1 || r.right > innerWidth + 1)) wrong.push(`${name} hangs over`); if (e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== "inline") wrong.push(`${name} is cut off`); const [a, b] = [light(getComputedStyle(e).color), light(behind(e))].sort((x, y) => y - x), much = (a + 0.05) / (b + 0.05); if (much < 4.4 && !e.disabled && !e.closest(".out, .empty, :disabled")) wrong.push(`${name} is faint, ${much.toFixed(1)}`); if (e.matches("button, .button") && !e.closest("#songs") && r.height < 36) wrong.push(`${name} is ${r.height.toFixed(0)} high`); }
    const boxes = [...document.querySelectorAll(".deck > *, .pup, #locks label")].filter(shown).map((e) => [e, e.getBoundingClientRect()]); for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const [[e, p], [f, q]] = [boxes[i], boxes[j]]; if (!e.contains(f) && !f.contains(e) && Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) wrong.push(`${e.textContent.trim().slice(0, 18)} lies on ${f.textContent.trim().slice(0, 18)}`); }
    const inked = [...document.querySelectorAll(".pup canvas")].map((c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 0; return n / (d.length / 4); }); if (inked.some((x) => x < 0.1)) wrong.push(`a picture is empty: ${inked.map((x) => x.toFixed(2))}`);
    return [...new Set(wrong)]; }); check(`at ${w} wide nothing is cut off, faint, too small to press or on top of another`, seen.length === 0, seen.slice(0, 12).join("; ")); }
  await b.viewport(1280, 900); await wait(300); await b.run(() => { gap = 0; });
  await key("Enter"); await until((s) => s.job === "litter", 2000); await wait(300); t = Date.now(); await click("#stop"); check("what is stopped stops", !!(await until((s) => s.job === null, 8000)), since(t));
  await key("1"); t = Date.now(); await key("g"); const track = await until((s) => s.tracks === 1 && s.job === null); check("one grows into a track", track?.track.seconds >= 60 && track.track.seconds <= 240, `${track?.track?.seconds.toFixed(0)} s of it in ${since(t)}`);
  const plays = await until((s) => !s.paused && s.now > 0.3, 8000); check("it plays, and the litter is still", plays && !plays.on, JSON.stringify(await state()).slice(0, 300));
  await b.run(() => { const s = document.getElementById("seek"); s.value = 0.5; s.dispatchEvent(new Event("input")); }); check("it goes where it is told", !!(await until((s) => Math.abs(s.now / s.track.seconds - 0.5) < 0.05, 4000)));
  await click("#listen"); check("it pauses", (await until((s) => s.paused, 2000)) !== null); await b.picture("out/track.png", 1280, 1600); await b.picture("out/track-phone.png", 375, 812); await b.viewport(1280, 900);
  const saved = await b.run(async () => { const a = document.getElementById("save"), x = new Uint8Array(await breed.blob.arrayBuffer()); if (a.href !== breed.state.track.url) throw new Error("another file is offered"); let top = 0; const v = new Int16Array(x.buffer, 44); for (let i = 0; i < v.length; i += 5) top = Math.max(top, Math.abs(v[i])); return { name: a.download, kind: String.fromCharCode(...x.slice(0, 4)), seconds: (x.length - 44) / 4 / 48000, top }; }).catch((e) => ({ error: e.message }));
  check("what is saved is a WAV as long as what is heard", saved.kind === "RIFF" && Math.abs(saved.seconds - track.track.seconds) < 0.01 && saved.top > 8000, JSON.stringify(saved));
  t = Date.now(); await click("#other"); const other = await until((s) => s.tracks === 2 && s.job === null); check("another is another", other && other.track.url !== track.track.url, `${other?.track.name} in ${since(t)}`);
  check("the page was never held up", (await b.run(() => gap)) < 400, `${(await b.run(() => gap)).toFixed(0)} ms`);
  // ---- With the net ----
  t = Date.now(); const net = await until((s) => /has been told|Nobody sings|guessed at: the net/.test(s.net), 420000); check("the net tells the song apart meanwhile", net && !/guessed at: the net/.test(net.net), `${net?.net}, after ${since(t)} more`);
  await b.run(() => scrollTo(0, 0)); await key("1"); await key("Enter"); check("and the litters go on, cut from that", !!(await until((s) => s.job === null && s.litter.length === 4 && s.litters >= 3 && s.on)));
  await b.run(() => [...document.querySelectorAll("#songs button")].find((x) => x.textContent === "two").click()); await wait(500); await click("#cancel").catch(() => {}); check("a song that is called off is gone", !!(await until((s) => s.state === "empty", 3000)));
  if (mp3) { t = Date.now(); await give(["song.mp3", readFileSync(mp3)]); check("an MP3 is bred from", !!(await until((s) => s.litter.length === 4 && s.job === null)), since(t)); check("what he liked is still known", (await state()).taste.length > 20); }
  const asked = await b.run(() => performance.getEntriesByType("resource").map((e) => e.name).filter((n) => !n.startsWith(location.origin) && !/^(blob|data):/.test(n))); check("it asks nobody for anything", asked.length === 0, asked.join(" "));
  const bad = b.log.filter((x) => x.startsWith("error")); check("no error is left in the log", bad.length === 0, bad.join("; ").slice(0, 900));
  // ---- The same page where the net cannot be had, and where a page is not shut off from others ----
  const poor = await new Promise((done) => { const s = createServer(async (q, a) => { if (/^\/(vendor|models)\//.test(q.url)) { a.writeHead(404).end(); return; } const r = await fetch(new URL(q.url, site)); a.writeHead(r.status, Object.fromEntries(["content-type", "content-security-policy"].map((h) => [h, r.headers.get(h) ?? "text/plain"]))).end(Buffer.from(await r.arrayBuffer())); }).listen(0, "127.0.0.1", () => done(s)); });
  await b.go(`http://localhost:${poor.address().port}/`); t = Date.now(); await give(["one.wav", one]); const without = await until((s) => s.litter.length === 4 && s.job === null); check("without the net there is a litter all the same", !!without && /guessed at: the net/.test(without.net), `${since(t)}; alone ${await b.run(() => crossOriginIsolated)}; ${without?.net}`);
  await click("#another"); const whole = await until((s) => s.tracks === 1 && s.job === null); check("and a whole track, unasked, that plays", !!whole && !!(await until((s) => !s.paused && s.now > 0.2, 8000)), `${whole?.track.seconds.toFixed(0)} s`);
  poor.closeAllConnections(); poor.close();
} catch (error) { failed++; console.log(`FAILS  ${error.stack}\n${b.log.join("\n")}\n${JSON.stringify(await state().catch(() => null))}`); }
await b.close(); server.close(); process.exit(failed ? 1 : 0);
