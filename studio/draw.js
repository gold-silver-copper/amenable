// The remix from left to right, and under it the track it was cut from. What sounds just now is
// lit on the track, with a line down to it: one sees the knife jump.

const COLOURS = { cold: [94, 66, 128], hot: [255, 79, 123], ink: "#f1edf4", track: "#5b4a6b" };
const between = (a, b, x) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * x)).join(" ")})`;

/** A remix as small as a line of a list. */
export function small(canvas, { outline, scenes }) {
  const w = canvas.width = 280, h = canvas.height = 48, pen = canvas.getContext("2d");
  for (let x = 0; x < w; x += 4) {
    const p = x / w, y = Math.max(2, Math.max(...outline.slice(Math.floor(p * outline.length), Math.floor(((x + 4) / w) * outline.length))) * h);
    pen.fillStyle = between(COLOURS.cold, COLOURS.hot, scenes.find((s) => p >= s.from && p < s.to)?.heat ?? 0);
    pen.fillRect(x, (h - y) / 2, 2, y);
  }
}

export class Picture {
  constructor(canvas) {
    this.canvas = canvas; this.pen = canvas.getContext("2d"); this.shown = null; this.at = 0;
    new ResizeObserver(() => { this.still = null; this.draw(this.at); }).observe(canvas);
  }
  show(remix, track) { this.shown = { remix, track }; this.still = null; this.draw(0); }
  /** All that does not move: once as it is before it is heard, once after. */
  prepare(w, h, dots) {
    const { remix, track } = this.shown, high = Math.round(h * 0.74), low = h - high - Math.round(h * 0.1);
    const layer = (lit) => {
      const c = new OffscreenCanvas(w, h), pen = c.getContext("2d"), bar = Math.max(1, Math.round(2 * dots)), gap = Math.max(1, Math.round(dots));
      for (let x = 0; x < w; x += bar + gap) {
        const p = x / w, scene = remix.scenes.find((s) => p >= s.from && p < s.to), a = Math.floor(p * remix.outline.length), z = Math.max(a + 1, Math.floor(((x + bar + gap) / w) * remix.outline.length));
        const y = Math.max(bar, Math.max(...remix.outline.slice(a, z)) * high);
        pen.globalAlpha = lit ? 1 : 0.42;
        pen.fillStyle = between(COLOURS.cold, COLOURS.hot, scene?.heat ?? 0);
        pen.fillRect(x, (high - y) / 2, bar, y);
        const b = Math.floor(p * track.outline.length), t = Math.max(bar, Math.min(1, track.outline[b]) * low);
        pen.globalAlpha = 1; pen.fillStyle = COLOURS.track;
        pen.fillRect(x, h - low / 2 - t / 2, bar, t);
      }
      return c;
    };
    this.still = { off: layer(false), lit: layer(true), high, low };
  }
  /** As it is at a part of the whole, 0 to 1. */
  draw(at) {
    this.at = at;
    if (!this.shown) return;
    const { canvas, pen } = this, dots = Math.min(2, devicePixelRatio || 1), w = Math.round(canvas.clientWidth * dots), h = Math.round(canvas.clientHeight * dots);
    if (!w || !h) return;
    if (!this.still) { canvas.width = w; canvas.height = h; this.prepare(w, h, dots); }
    const { off, lit, high, low } = this.still, x = Math.round(at * w), { words } = this.shown.remix;
    pen.clearRect(0, 0, w, h);
    pen.drawImage(off, 0, 0);
    if (x) pen.drawImage(lit, 0, 0, x, high, 0, 0, x, high);
    pen.fillStyle = pen.strokeStyle = COLOURS.ink; pen.lineWidth = Math.max(1, dots);
    pen.fillRect(x - dots, 0, 2 * dots, high);
    for (let i = 0; i < words.length; i += 4) if (words[i] <= at && at < words[i + 1]) {
      const a = words[i + 2] * w, z = words[i + 3] * w;
      pen.globalAlpha = 0.85; pen.fillRect(a, h - low, Math.max(3 * dots, z - a), low);
      pen.globalAlpha = 0.5; pen.beginPath(); pen.moveTo(x, high); pen.lineTo(a, h - low); pen.stroke();
      pen.globalAlpha = 1;
    }
  }
}
