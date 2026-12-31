// The page's side of the sound. A text goes into the sandbox and comes out as plain numbers, which are looked at here; those go to the thread that has
// the song, which plays them into the sound card's own; and a new version takes over from the last on a bar.

import { RATE, barOf } from "../engine/bars.js";

const HOME = new URL("../", import.meta.url);
/** What the sandbox needs to run a text: this and all that it asks for. */
const ROOT = "ghost/worker.js";

/** Those files, by their paths from the root. */
async function sources() {
  const files = {};
  const fetched = async (path) => {
    if (path in files) return;
    files[path] = "";
    const answer = await fetch(new URL(path, HOME));
    if (!answer.ok) throw new Error(`${path} did not load (${answer.status})`);
    files[path] = await answer.text();
    await Promise.all([...files[path].matchAll(/^\s*(?:import|export)\b[^"';]*?\bfrom\s*["'](\.[^"']+)["']/gm)].map((m) => fetched(new URL(m[1], `http://x/${path}`).pathname.slice(1))));
  };
  await fetched(ROOT);
  return files;
}
/** Seconds a text may go without a word before it is ended, and those in which it has to be done; and how long the player may be silent. */
const PATIENCE = 6, AT_MOST = 30;
/** How many ms of work a second of sound may cost before a machine is slow; and the seconds played unheard before a place that is gone to. */
const SLOW = 300, BEFORE = { quick: 3, slow: 1 };
/** Seconds before a bar that a version is asked to be ready for it. */
const MARGIN = 0.6;

const text = (x, most) => String(x ?? "").slice(0, most), number = (x, a, b) => (typeof x === "number" && x >= a && x <= b ? x : a), list = (x, most) => (Array.isArray(x) ? x : []).slice(0, most), rows = (x, most, wide) => list(x, most).filter((r) => Array.isArray(r) && r.length === wide);
/** What is to be shown of a text, as it came out of the sandbox, held to what a page can bear. */
function shown(v) {
  const frames = number(v?.frames, RATE, RATE * 3600), at = list(v?.at, 514);
  if (at.length < 2 || at.length > 513 || at[0] !== 0 || at.some((f, i) => !(typeof f === "number" && f <= frames && (!i || f > at[i - 1])))) throw new TypeError("a score without its bars");
  return {
    light: text(v.light, 12e6), title: text(v.title, 80), bpm: number(v.bpm, 40, 320), key: text(v.key, 80), frames, at, players: list(v.players, 40).map((p) => text(p, 24)),
    lit: rows(v.lit, 400000, 8), cuts: rows(v.cuts, 100000, 6).filter((r) => r.every(Number.isFinite)),
    sections: list(v.sections, 128).map((s) => ({ name: text(s.name, 40), bar: number(s.bar, 0, 512), bars: number(s.bars, 1, 512), heat: number(s.heat, 0, 1), ...(s.meter !== undefined && { meter: number(s.meter, 2, 12) }) })),
  };
}
/** What is to be played, as far as a page can tell. (Whoever plays it looks at each thing as he comes to it.) */
function playable(s) {
  if (!s || !(s.frames > 0 && s.frames <= RATE * 1200) || !Array.isArray(s.events) || s.events.length > 100000 || !Array.isArray(s.players) || s.players.length > 40) throw new TypeError("that is no score");
  return s;
}

export class Host {
  /** `told` hears `{ playing }` (what is to be shown of what is heard now), `{ from }` (a bar), `{ fault, line }`, `{ ended }`. */
  constructor(told) {
    this.told = told; this.next = 1;
    /** The version that is heard, and the one that is to follow it. */
    this.now = this.coming = null;
    /** What the worklet said last. */
    this.status = { id: 0, frame: 0, have: 0, ended: false, lost: 0, gaps: 0, bad: 0, peak: 0, time: 0 };
    this.cost = null; this.volume = 0.85; this.saves = new Map();
  }
  async start() {
    this.hire();
    const all = sources(), frame = Object.assign(document.createElement("iframe"), { hidden: true, title: "where the code runs", src: new URL("studio/sandbox.html", HOME).href });
    frame.setAttribute("sandbox", "allow-scripts");
    const open = new Promise((done, no) => { const late = setTimeout(() => no(new Error("the frame in which code runs did not open")), 20000); addEventListener("message", ({ data, source }) => { if (data === "here" && source === frame.contentWindow) { clearTimeout(late); done(); } }); });
    document.body.append(frame);
    const [files] = await Promise.all([all, open]);
    this.sandbox = frame.contentWindow; this.sandbox.postMessage({ files }, "*");
  }
  /** Somebody who plays, with the song in his hands. (One who has fallen silent is let go, and another hired.) */
  hire() {
    this.player?.terminate();
    this.player = new Worker(new URL("engine/player.js", HOME), { type: "module" });
    this.player.onmessage = ({ data }) => this.heard(data);
    this.player.onerror = (e) => { e.preventDefault(); this.told({ fault: e.message || "the player did not start" }); };
    if (this.tape) this.player.postMessage({ does: "tape", tape: this.tape });
  }
  /** Another song on the machine. */
  put(tape) { this.stop(); this.tape = tape; this.player.postMessage({ does: "tape", tape }); }
  stop() { if (this.coming) this.close(this.coming); if (this.now) this.close(this.now); this.now = this.coming = null; this.out?.port.postMessage({ stop: true }); this.status = { ...this.status, frame: 0, ended: false }; }

  /** Sound has to be asked for by a hand: called from a click. */
  async sound() {
    if (this.out) return;
    if (!globalThis.AudioWorkletNode) throw new Error("This page needs https (or localhost) to make a sound.");
    this.context ??= new AudioContext({ sampleRate: RATE, latencyHint: "playback" });
    await this.context.audioWorklet.addModule(new URL("engine/worklet.js", HOME));
    if (this.out) return;
    this.gain = new GainNode(this.context, { gain: this.volume });
    this.out = new AudioWorkletNode(this.context, "muzyka-out", { numberOfInputs: 0, outputChannelCount: [2] });
    this.out.connect(this.gain).connect(this.context.destination);
    this.out.port.onmessage = ({ data }) => this.reported(data);
    if (this.coming?.view) this.begin(this.coming);
  }
  /** A text run in the sandbox: `{ promise, close }`. It gives `{ view, score }`, or is ended when it says nothing. */
  run(what, seed) {
    const id = this.next++, { port1: port, port2 } = new MessageChannel(), end = () => { clearTimeout(timer); port.onmessage = null; port.close(); this.sandbox.postMessage({ close: id }, "*"); };
    let timer, no;
    const promise = new Promise((done, fails) => {
      no = fails;
      const last = performance.now() + AT_MOST * 1000, waits = () => { clearTimeout(timer); timer = setTimeout(() => { end(); fails(new Error("it never finished writing: is there a loop without an end?")); }, Math.min(PATIENCE * 1000, Math.max(0, last - performance.now()))); };
      waits();
      port.onmessage = ({ data: m }) => {
        if (m?.alive) { waits(); return; }
        end();
        if (m?.fault !== undefined) { fails(Object.assign(new Error(text(m.fault, 500)), { line: Number.isInteger(m.line) ? m.line : null })); return; }
        try { done({ view: shown(m.view), score: playable(m.score) }); } catch (e) { fails(e); }
      };
      this.sandbox.postMessage({ id, what, seed }, "*", [port2]);
    });
    return { promise, close: () => { end(); no(Object.assign(new Error("not needed any more"), { gone: true })); } };
  }
  /** Opens a version. `keep` has it take over at a bar of what is heard; or it begins at `bar`. */
  async open(what, seed, { keep = false, bar = 0 } = {}) {
    if (this.coming) this.close(this.coming);
    const v = { id: this.next++, keep, bar, at: null, tries: 0, traces: [], view: null, score: null };
    this.coming = v;
    v.text = this.run(what, seed);
    try { Object.assign(v, await v.text.promise); v.text = null; } catch (e) { if (this.coming === v) this.coming = null; if (!e.gone) this.told({ fault: e.message, line: e.line ?? null }); return; }
    if (this.coming !== v) return;
    this.told({ written: v.view });
    this.begin(v);
  }
  close(v) {
    clearTimeout(v.timer); v.text?.close(); v.text = null;
    this.player.postMessage({ does: "close", id: v.id });
    if (v === this.coming) { this.coming = null; this.out?.port.postMessage({ drop: true }); }
  }
  failed(v, fault) { if (v === this.now) { this.now = null; this.out.port.postMessage({ stop: true }); } this.close(v); this.told({ fault, line: null }); }
  /** Has it rendered from the bar it is to take over at. */
  begin(v) {
    if (!this.out) return;
    const { at } = v.view;
    if (v.keep && this.now && !this.status.ended) {
      const heard = this.now.view.at, bar = Math.ceil(barOf(heard, this.status.frame + MARGIN * 2 ** v.tries * RATE));
      [v.bar, v.at] = bar < Math.min(at.length, heard.length) - 1 ? [bar, heard[bar]] : [0, null];
    } else v.at = null;
    v.traces = []; v.waits = true;
    const start = at[Math.min(v.bar, at.length - 2)], { port1, port2 } = new MessageChannel();
    this.out.port.postMessage({ add: v.id, start, port: port1 }, [port1]);
    if (v.tries) this.player.postMessage({ does: "close", id: v.id });
    this.player.postMessage({ does: "open", id: v.id, score: v.score, start, before: this.cost > SLOW ? BEFORE.slow : BEFORE.quick }, [port2]);
    this.waiting(v);
  }
  /** The player has to give a sign of life now and then. */
  waiting(v) { clearTimeout(v.timer); v.timer = setTimeout(() => { if (v !== this.coming || !v.waits) return; this.hire(); this.now = null; this.out.port.postMessage({ stop: true }); this.failed(v, "it writes no sound: is one of its players stuck?"); }, 2 * PATIENCE * 1000); }

  /** What the player says. */
  heard(m) {
    if (m.alive) { this.spoke = this.status.time; if (this.coming?.waits) this.waiting(this.coming); return; }
    const save = this.saves.get(m.id);
    if (save) { if (m.part !== undefined) save.tell(m.part); else { this.saves.delete(m.id); if (m.file) save.done(m.file); else save.no(new Error(text(m.fault, 500))); } return; }
    const v = [this.now, this.coming].find((x) => x?.id === m.id);
    if (!v) return;
    if (m.fault !== undefined) this.failed(v, text(m.fault, 500));
    else if (m.trace) { if (v.traces.push(m.trace) > 360) v.traces.shift(); }
    else if (m.ready && v === this.coming) {
      v.waits = false; clearTimeout(v.timer);
      // (Too late for its bar: a later one, and more time.)
      if (v.at !== null && this.status.frame > v.at - 2400 && v.tries++ < 4) { this.begin(v); return; }
      this.out.port.postMessage({ play: v.id, at: v.at });
    } else if (typeof m.cost === "number") this.cost = m.cost;
  }
  /** What the worklet says, some fifty times a second. */
  reported(m) {
    const was = this.status;
    this.status = m;
    if (this.coming && m.id === this.coming.id) {
      const before = this.now;
      [this.now, this.coming] = [this.coming, null];
      if (before) this.close(before);
      this.told({ playing: this.now.view });
    }
    if (!this.now) return;
    if (m.have || m.ended || m.id !== was.id) this.spoke = m.time;
    if (m.ended && !was.ended && m.id === this.now.id) this.told({ ended: true });
    else if (m.time - this.spoke > 2 * PATIENCE) { const v = this.now; this.hire(); this.failed(v, "the player has stopped writing sound"); }
  }
  /** What stands there as a file: `tell` hears how far it is. The same text, the same renderer, from its first bar. */
  async save(what, seed, tell = () => {}) {
    const { score } = await this.run(what, seed).promise, id = this.next++;
    return new Promise((done, no) => { this.saves.set(id, { done, no, tell }); this.player.postMessage({ does: "save", id, score }); });
  }

  /** The frame being heard, between two reports too. */
  get frame() {
    if (!this.now) return 0;
    const { frame, time, ended } = this.status, { currentTime, baseLatency = 0 } = this.context;
    return ended ? frame : Math.max(0, frame + (Math.min(0.1, currentTime - time) - baseLatency) * RATE);
  }
  /** What the players are at, at a frame: `{ scope, seen }`, or nothing. */
  trace(frame) { const all = this.now?.traces ?? [], t = all.findLast((x) => x.f <= frame) ?? all[0]; return t && frame - t.f < 9600 && frame >= t.f - 4800 ? t : null; }
  get playing() { return this.context?.state === "running" && !!this.now; }
  fade(to) { this.gain.gain.setTargetAtTime(to, this.context.currentTime, 0.006); }
  async pause() { this.fade(0); await new Promise((r) => setTimeout(r, 40)); await this.context.suspend(); }
  async resume() { await this.context.resume(); this.fade(this.volume); }
}
