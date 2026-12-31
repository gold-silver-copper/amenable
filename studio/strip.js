// The song on its tape, drawn over the code: all of it from end to end, and in it whatever is being played from it just now. A cut that jumps is seen to jump.

const BEATS = (beats, x) => { const k = Math.max(0, Math.min(beats.length - 2, Math.floor(x))); return beats[k] + (beats[k + 1] - beats[k]) * (x - k); };

export class Strip {
  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext("2d"); this.score = null; this.song = null; }
  /** Another song: how loud it is from end to end, and where its beats are. */
  open(song) { Object.assign(this, { song, score: null, back: null, trail: [] }); }
  /** What is played of it: `cuts` of a score, `[frame, frames, player, from which beat, how many, backwards]`. */
  plays(score) { this.score = score; this.next = 0; this.last = -1; this.on = []; }
  fit() { const { canvas } = this, { width, height } = canvas.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1); if (!width) return; canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr); Object.assign(this, { width, height, dpr }); }
  draw(frame, colours) {
    const { g, song, score, width, height, dpr } = this;
    if (!song || !width) return;
    const { looks, heard } = song, total = heard.seconds * 48000, x = (beat) => (BEATS(heard.beats, heard.first + beat) / total) * width;
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = colours.paper; g.fillRect(0, 0, width, height);
    const mid = height / 2, many = Math.floor(width / 3), rows = looks.all.length;
    const wave = (from, to, colour, alpha, of = looks.all) => { g.fillStyle = colour; g.globalAlpha = alpha; for (let i = Math.max(0, Math.floor((from / width) * many)); i < Math.min(many, Math.ceil((to / width) * many)); i++) { let m = 0; for (let k = Math.floor((i * rows) / many); k < ((i + 1) * rows) / many; k++) m = Math.max(m, of[k] ?? 0); const h = Math.max(1, m * (height - 8)); g.fillRect(i * 3, mid - h / 2, 2, h); } g.globalAlpha = 1; };
    wave(0, width, colours.dim, 0.55); wave(0, width, colours.ink, 0.8, looks.voice);
    if (!score) return;
    // What sounds now, and what has just.
    if (frame < this.last - 4800) { this.next = 0; this.on = []; }
    this.last = frame;
    for (; score.cuts[this.next]?.[0] <= frame; this.next++) this.on.push(score.cuts[this.next]);
    this.on = this.on.filter(([f, n]) => frame - f - n < 14000);
    for (const [f, n, , from, long, rev] of this.on.slice(-24)) {
      const a = x(from), b = Math.max(a + 3, x(from + long)), fades = 1 - Math.max(0, frame - f - n) / 14000, done = Math.min(1, (frame - f) / n), at = rev ? b - (b - a) * done : a + (b - a) * done;
      g.globalAlpha = 0.18 * fades; g.fillStyle = colours.tune; g.fillRect(a, 0, b - a, height); g.globalAlpha = 1;
      wave(a, b, colours.tune, fades);
      if (fades === 1) { g.fillStyle = colours.tune; g.fillRect(at - 1.5, 0, 3, height); }
    }
    g.globalAlpha = 1;
  }
}
