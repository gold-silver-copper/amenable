// The workshop: hears the song, breeds, renders. All that takes time is done here, a little at a time, so that whoever listens can change his mind in the middle of it. Of two wishes the later holds.
import { listen, singing } from "../song/listen.js";
import { fitted } from "../song/fit.js";
import { GRAIN } from "../song/parts.js";
import { Bench, one, unassisted } from "../breed/search.js";
import { Breeder } from "../breed/litter.js";
import { Taste } from "../breed/taste.js";
import { express } from "../breed/score.js";
import { playing, wavOf } from "../play/render.js";
import { RATE } from "../song/file.js";
import { called, picture, told } from "./says.js";

let bench = null, breeder = null, taste = new Taste(), wish = 0, waiting = null, busy = false;
const post = (what, move = []) => postMessage(what, move);
/** Lets whoever has something to say come in. */
const { port1, port2 } = new MessageChannel(); let woken = null; port1.onmessage = () => woken?.();
const tick = () => new Promise((done) => { woken = done; port2.postMessage(0); });
class Stopped extends Error {}
/** Work that comes a little at a time, to its end or until something else is wished. */
async function through(work, mine, each = () => {}) { for (let last = 0; ;) { const { done, value } = work.next(); if (done) return value; each(value); if (performance.now() - last > 12) { await tick(); last = performance.now(); } if (mine !== wish) throw new Stopped(); } }

/** One of a litter as the page wants it. */
function shown(x) {
  const { l, r, score, span, judged } = x.sound; x.sound = null;
  return [{ id: x.id, name: called(x.tree), told: told(x.tree, score), from: x.from.map((p) => p.id).filter(Boolean), by: x.by, traits: Object.fromEntries(["dense", "dark", "chopped", "sung", "lift"].map((k) => [k, x.read[k]])), said: judged.said, picture: picture(score, span), tempo: score.pace.tempo, l, r }, [l.buffer, r.buffer]];
}
async function track(tree, mine, title, n = 0) {
  const score = express(tree, bench.heard), { l, r } = await through(playing(score, bench.heard, bench.cloth(score)), mine, (part) => post({ at: "track", part, say: "Playing it through" })), wav = wavOf(l, r), many = 1200, shape = new Float32Array(many);
  for (let k = 0; k < many; k++) { let e = 0; const a = Math.floor((k * l.length) / many), b = Math.floor(((k + 1) * l.length) / many); for (let i = a; i < b; i++) e += l[i] * l[i] + r[i] * r[i]; shape[k] = Math.sqrt(e / (2 * (b - a) || 1)); }
  post({ track: { title, n, name: called(tree), told: told(tree, score), seconds: l.length / RATE, tempo: score.pace.tempo, scenes: score.scenes.map((s) => ({ kind: s.kind, name: String(Array.isArray(s.name) ? s.name[0] : s.name ?? ""), from: (s.at * score.pace.step) / RATE, to: ((s.at + s.bars * score.n) * score.pace.step) / RATE })), shape, wav } }, [wav, shape.buffer]);
}

const DOES = {
  async open({ l, r, taste: said, seed }, mine) {
    taste = Taste.from(said); bench = null; late = null;
    const { song } = fitted({ l, r }); post({ at: "hearing", part: 0, say: "Finding its beat" }); await tick();
    // (It is one piece of work, and says how far it is; what it says goes out all the same.)
    const heard = listen(song, null, (part) => post({ at: "hearing", part, say: part < 0.6 ? "Finding its beat" : part < 0.88 ? "Finding its key and who sings" : "Finding its hook" })); await tick();
    if (mine !== wish) throw new Stopped();
    bench = new Bench(song, null, heard); breeder = new Breeder(bench, taste, seed);
    post({ heard: { bpm: heard.bpm, key: heard.key.name, meter: heard.meter, bars: heard.bars, hook: heard.beats[heard.first + heard.phrases[heard.hooks[0]].bar * heard.meter] / RATE } });
    await through(breeder.begin(), mine, (part) => post({ at: "breeding", part, say: "Breeding the first ones" }));
    await DOES.litter({ kept: [], thrown: [], locked: [] }, mine);
  },
  async litter({ kept, thrown, locked, heardOnes = [] }, mine) {
    const by = (all) => all.map((id) => breeder.known.get(id)).filter(Boolean), ones = by(heardOnes);
    if (ones.length && kept.length + thrown.length) { taste.learn(ones, by(kept)); breeder.archive = null; post({ taste: JSON.stringify(taste), likes: taste.told }); }
    let many = 0; const outs = [];
    post({ at: "litter", part: 0, say: "Breeding" });
    // (What he has just said is heard by the next strangers too.)
    if (!breeder.archive) await through(breeder.begin(260), mine);
    await through(breeder.next({ kept: by(kept), thrown: by(thrown), locked, tell: (why) => outs.push(why) }), mine, (x) => { if (x?.ready) { const [pup, move] = shown(x.ready); post({ pup, part: ++many / 4 }, move); } else post({ at: "litter", part: many / 4, say: outs.length ? `Listening. ${outs.length} thrown out: one ${outs.at(-1) || "was not good enough"}` : "Listening to them first" }); });
    post({ born: true, outs });
  },
  async grow({ id }, mine) { const x = breeder.known.get(id); await track(x.tree, mine, called(x.tree)); },
  async another({ n }, mine) {
    const { best } = await through(unassisted(bench, n, { likes: taste.likes, weigh: taste.weigh, seconds: bench.heard.frames / RATE / 3 }), mine, ({ stage, part }) => post({ at: "track", part: part * 0.5, say: stage === "breeding" ? "Breeding one by itself" : "Listening to what it found" }));
    await track(best.tree, mine, `${called(best.tree)}`, n);
  },
  /** The net has told voice and drums from the band. It is waited with until nobody is at work. */
  async parts({ vl, vr, dl, dr }) {
    if (!bench) return;
    const whole = (x) => Float32Array.from(x, (v) => v * GRAIN), { parts } = fitted(bench.song, { voice: { l: whole(vl), r: whole(vr) }, drums: { l: whole(dl), r: whole(dr) } });
    bench.told(parts, singing(bench.heard, parts.voice)); breeder.archive = null; post({ told: bench.heard.sings });
  },
};
async function work() {
  if (busy) return; busy = true;
  while (waiting) {
    const { does, ...what } = waiting; waiting = null;
    try { await DOES[does](what, wish); if (!waiting) post({ done: does }); } catch (error) { if (!(error instanceof Stopped)) post({ wrong: String(error?.message ?? error), does }); else post({ stopped: does }); }
    if (late && !waiting) { const x = late; late = null; try { await DOES.parts(x); } catch (error) { post({ note: `The net's parts could not be used: ${error?.message ?? error}` }); } }
  }
  busy = false;
}
let late = null;
onmessage = ({ data }) => {
  if (data.does === "parts") { late = data; if (!busy) { waiting = { does: "parts", ...late }; late = null; work(); } return; }
  wish++;
  if (data.does === "stop") { waiting = null; return; }
  waiting = data; work();
};
