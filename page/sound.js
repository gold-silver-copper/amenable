// What is heard: a remix as seconds that come in while it is played. It waits for a second that is not there yet, and goes on by itself when it is.
export const RATE = 48000;

export class Sound {
  constructor() { this.chunks = []; this.long = 0; this.at = 0; this.on = false; this.playing = []; this.context = null; this.next = 0; this.since = null; this.waits = false; setInterval(() => this.feed(), 120); }
  /** To be called from a click or a key: a browser gives no sound otherwise. */
  wake() { this.context ??= new AudioContext({ sampleRate: RATE, latencyHint: "playback" }); if (this.context.state !== "running") this.context.resume().catch(() => {}); }
  /** Another remix, `seconds` long, of which nothing is there yet. */
  fresh(seconds) { this.hush(); this.chunks = []; this.long = seconds; }
  /** The second that begins at second `k`. */
  put(k, l, r) { this.chunks[k] = [l, r]; }
  has(second) { return !!this.chunks[Math.floor(second)]; }
  get ended() { return this.long > 0 && this.at >= this.long - 0.02; }
  /** Where it is, in seconds. */
  where() { if (this.since === null) return this.at; return Math.min(this.long, this.at + Math.max(0, this.context.currentTime - this.since)); }
  play() { this.wake(); if (this.ended) this.at = 0; this.on = true; this.feed(); }
  pause() { this.at = this.where(); this.on = false; this.hush(); }
  seek(second) { this.at = Math.max(0, Math.min(this.long, second)); this.hush(); this.feed(); }
  hush() { if (this.since !== null) this.at = this.where(); this.since = null; this.waits = false; for (const x of this.playing) { x.onended = null; try { x.stop(); } catch { /* It had not begun. */ } } this.playing = []; }
  feed() {
    const { context } = this;
    if (!this.on || !context || context.state !== "running" || !this.long) return;
    if (this.since !== null && this.next - context.currentTime < 0.02 && this.second < this.long) { this.at = Math.min(this.where(), this.second); this.hush(); }
    if (this.since === null) {
      if (this.ended) { this.on = false; this.onend?.(); return; }
      const k = Math.floor(this.at), last = Math.min(Math.ceil(this.long), k + 2);
      for (let i = k; i < last; i++) if (!this.chunks[i]) { this.waits = true; return; }
      this.waits = false; this.second = this.at; this.next = context.currentTime + 0.06; this.since = this.next;
    }
    while (this.next - context.currentTime < 3.5 && this.second < this.long && this.chunks[Math.floor(this.second + 1e-6)]) {
      const k = Math.floor(this.second + 1e-6), [l, r] = this.chunks[k], from = Math.max(0, this.second - k), buffer = context.createBuffer(2, l.length, RATE), source = context.createBufferSource(), long = l.length / RATE - from;
      buffer.copyToChannel(l, 0); buffer.copyToChannel(r, 1);
      source.buffer = buffer; source.connect(context.destination); source.start(this.next, from);
      this.playing.push(source); source.onended = () => { this.playing = this.playing.filter((x) => x !== source); };
      this.next += long; this.second = k + 1; if (l.length < RATE) this.second = this.long;
    }
    if (this.second >= this.long && context.currentTime >= this.next) { this.hush(); this.at = this.long; this.on = false; this.onend?.(); }
  }
}
/** Two sides as a WAV of 16 bits. */
export function wavOf(l, r) {
  const v = new DataView(new ArrayBuffer(44 + 4 * l.length)), text = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); v.setUint32(4, 36 + 4 * l.length, true); text(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, RATE, true); v.setUint32(28, 4 * RATE, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); text(36, "data"); v.setUint32(40, 4 * l.length, true);
  for (let i = 0; i < l.length; i++) { v.setInt16(44 + 4 * i, Math.max(-1, Math.min(1, l[i])) * 32767, true); v.setInt16(46 + 4 * i, Math.max(-1, Math.min(1, r[i])) * 32767, true); }
  return new Blob([v.buffer], { type: "audio/wav" });
}
