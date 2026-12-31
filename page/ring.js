// A litter sounding: all of it goes round together from one clock, and one of it is let through. So going from one to another is a change of who is heard, on the beat and without a hole.
const RATE = 48000, OVER = 0.012;
export class Ring {
  constructor() { this.voices = new Map(); this.heard = null; this.begun = 0; this.on = false; this.long = 0; }
  /** (A browser lets a page sound only once somebody has done something on it.) */
  get audio() { if (!this.context) { this.context = new AudioContext({ sampleRate: RATE, latencyHint: "interactive" }); this.main = this.context.createGain(); this.main.connect(this.context.destination); } return this.context; }
  add(id, l, r) {
    const b = this.audio.createBuffer(2, l.length, RATE); b.copyToChannel(l, 0); b.copyToChannel(r, 1);
    const v = { buffer: b, gain: this.audio.createGain(), node: null }; v.gain.gain.value = 0; v.gain.connect(this.main); this.voices.set(id, v); this.long = b.duration;
    if (this.on) this.start(v);
  }
  /** Where all are in their round, in seconds. */
  get at() { return this.on ? Math.max(0, this.context.currentTime - this.begun) % (this.long || 1) : this.held ?? 0; }
  start(v) {
    const when = this.audio.currentTime + 0.03, d = v.buffer.duration;
    v.node = this.audio.createBufferSource(); v.node.buffer = v.buffer; v.node.loop = true; v.node.connect(v.gain); v.node.start(when, (((when - this.begun) % d) + d) % d);
  }
  async play() {
    await this.audio.resume();
    if (this.on) return; this.begun = this.audio.currentTime + 0.03 - (this.held ?? 0); this.on = true;
    for (const v of this.voices.values()) this.start(v);
  }
  pause() { if (!this.on) return; this.held = this.at; this.on = false; for (const v of this.voices.values()) { v.node?.stop(); v.node?.disconnect(); v.node = null; } }
  hear(id) { this.heard = id; const t = this.audio.currentTime; for (const [k, v] of this.voices) { const g = v.gain.gain; g.cancelScheduledValues(t); g.setTargetAtTime(k === id ? 1 : 0, t, OVER / 3); } }
  /** Lets go of all but these. */
  keep(ids) { for (const [k, v] of this.voices) if (!ids.includes(k)) { v.node?.stop(); v.node?.disconnect(); v.gain.disconnect(); this.voices.delete(k); } }
  clear() { this.pause(); this.keep([]); this.held = 0; this.heard = null; }
}
