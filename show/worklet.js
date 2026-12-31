// The last yard, on the sound card's own thread. It is sent the tape piece by piece, each with the frame it belongs at. A piece that belongs where something lies already takes its
// place: so whatever is changed is changed on its beat, and if the new comes too late the old goes on until it is there. Nothing here waits for anybody.

/** Frames that have to be in hand before it begins. */
const READY = 14400;

class Out extends AudioWorkletProcessor {
  constructor() {
    super();
    /** Pieces `{ at, l, r }` one after another; those whose place was taken, for as long as nothing newer reaches so far; the frame that is next; and whether it plays at all. */
    this.tape = []; this.spare = []; this.frame = 0; this.on = this.waits = false; this.end = Infinity; this.show = 0;
    // How far the last sample was off the first of what took its place: it is let go of slowly, so that no splice is a step.
    this.a = this.b = this.off = this.offR = 0; this.gaps = this.lost = this.turns = 0; this.dry = this.old = false; this.top = 0;
    this.port.onmessage = ({ data, ports }) => { if (data.port) { this.from?.close(); this.from = ports[0]; this.from.onmessage = ({ data }) => this.takes(data); } };
  }
  takes(m) {
    // (`show` counts the times it was told to begin elsewhere: what was on its way from before that is of no use.)
    if (m.begin !== undefined) { this.tape.length = this.spare.length = 0; this.frame = m.begin; this.show = m.show; this.end = Infinity; this.on = true; this.jumps = true; this.dry = false; this.waits = true; return; }
    if (m.show !== this.show) return;
    if (m.stop) { this.on = false; this.tape.length = this.spare.length = 0; this.jumps = true; return; }
    if (m.end !== undefined) { this.end = m.end; return; }
    const { at, l } = m, { tape } = this;
    if (at + l.length <= this.frame) return;
    this.end = Infinity;
    if (tape.length && tape.at(-1).at + tape.at(-1).l.length > at) this.spare = tape.map((p) => ({ ...p }));
    while (tape.length && tape.at(-1).at >= at) tape.pop();
    const last = tape.at(-1);
    if (last && last.at + last.l.length > at) { last.l = last.l.subarray(0, at - last.at); last.r = last.r.subarray(0, at - last.at); if (at < this.frame) this.jumps = true; }
    tape.push(m);
  }
  process(_, [[L, R = L]]) {
    const { tape } = this;
    for (let i = 0; i < L.length; i++) {
      let x = 0, y = 0;
      if (this.waits && tape.length && (this.end < Infinity || tape.at(-1).at + tape.at(-1).l.length - this.frame >= READY)) this.waits = false;
      if (this.on && !this.waits) {
        while (tape.length && tape[0].at + tape[0].l.length <= this.frame) tape.shift();
        const old = !tape[0] || tape[0].at > this.frame;
        if (old) while (this.spare.length && this.spare[0].at + this.spare[0].l.length <= this.frame) this.spare.shift();
        const p = old ? this.spare[0] : tape[0], k = p ? this.frame - p.at : -1;
        if (old !== this.old) { this.old = old; this.jumps = true; }
        if (k >= 0) { x = p.l[k]; y = p.r[k]; this.frame++; if (this.dry) { this.dry = false; this.jumps = true; } }
        else if (this.frame < this.end) { this.lost++; if (!this.dry) { this.dry = true; this.gaps++; this.jumps = true; } }
      }
      if (this.jumps) { this.off = this.a - x; this.offR = this.b - y; this.jumps = false; }
      if (this.off || this.offR) { x += this.off; y += this.offR; this.off = Math.abs(this.off) < 1e-5 ? 0 : this.off * 0.985; this.offR = Math.abs(this.offR) < 1e-5 ? 0 : this.offR * 0.985; }
      this.a = x; this.b = y;
      L[i] = x; R[i] = y;
      const m = Math.abs(x); if (m > this.top) this.top = m;
    }
    if (++this.turns % 8 === 0) {
      const last = tape.at(-1), said = { heard: this.frame, show: this.show, have: last ? last.at + last.l.length - this.frame : 0, gaps: this.gaps, lost: this.lost, top: this.top, over: this.on && this.frame >= this.end, time: currentTime };
      this.from?.postMessage(said); this.port.postMessage(said); this.top = 0;
    }
    return true;
  }
}
registerProcessor("live-out", Out);
