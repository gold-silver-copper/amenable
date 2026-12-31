// What is seen of it. On the skin every piece of the song is a stroke, as high as it lies in the song and rising as the song goes on: so a song that is left alone climbs evenly, one that
// stutters is a comb, what goes backwards falls. Under it stand the drums and the bass. What stands right of the line has been thought of and not been heard: there is still time to change it.

const COLD = [201, 211, 214], WARM = [242, 196, 78], HOT = [255, 90, 43];
const mixed = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
export const ground = (heat) => `rgb(${(heat < 0.5 ? mixed(COLD, WARM, heat * 2) : mixed(WARM, HOT, heat * 2 - 1)).join(" ")})`;
const INK = "#120e0c";

/** A canvas as sharp as the screen is: its width and height in the page's own pixels. */
function fitted(canvas, g) {
  const dots = Math.min(2, devicePixelRatio || 1), { clientWidth: w, clientHeight: h } = canvas;
  if (canvas.width !== Math.round(w * dots) || canvas.height !== Math.round(h * dots)) { canvas.width = Math.round(w * dots); canvas.height = Math.round(h * dots); }
  g.setTransform(dots, 0, 0, dots, 0, 0); g.clearRect(0, 0, w, h);
  return [w, h];
}
const barAt = (bars, frame) => { let [a, z] = [0, bars.length]; while (z - a > 1) { const m = (a + z) >> 1; if (bars[m].f <= frame) a = m; else z = m; } return a; };

export class Picture {
  constructor(skin, line) { this.skin = skin; this.line = line; this.g = skin.getContext("2d"); this.h = line.getContext("2d"); this.heat = 0.2; this.shown = ""; }

  /** How it stands at a frame: `{ bars, frame, total, outline, hook, frames }`. */
  draw({ bars, frame, seconds }) {
    const { g } = this, [w, h] = fitted(this.skin, g), now = bars.length ? bars[barAt(bars, frame)] : null;
    this.heat += ((now?.heat ?? 0.15) - this.heat) * 0.06;
    const colour = ground(this.heat);
    if (colour !== this.shown) { this.shown = colour; document.documentElement.style.setProperty("--ground", colour); }
    if (!now) return;
    const wide = Math.max(2.6, Math.min(6.5, w / 190)) * 48000, x0 = w * 0.42, x = (f) => x0 + ((f - frame) / wide) * w, low = h * 0.8, high = Math.min(h * 0.32, 150), tall = low - high, span = (seconds * 48000) || 1;
    g.lineCap = "butt"; g.fillStyle = g.strokeStyle = INK;
    for (let i = Math.max(0, barAt(bars, frame - x0 / w * wide) - 1); i < bars.length && x(bars[i].f) < w; i++) {
      const b = bars[i], from = b.f - b.first * b.step, at = (k) => x(from + k * b.step), thick = Math.max(3, 4 + 7 * b.heat);
      g.globalAlpha = 0.28; for (let k = Math.ceil(b.first / 4) * 4; k < b.S; k += 4) g.fillRect(at(k), k ? low : high * 0.6, 1, k ? h - low : h - high * 0.6);
      for (const [row, alpha, fat] of [[b.drawn.song, 0.62, thick], [b.drawn.voice, 1, thick * 0.55]]) for (const [a, n, where, how] of row) {
        // (A piece is drawn as steep as the song would go: twelve seconds from its bottom to its top, over and over.)
        const page = (where * span) / 48000 / 12, y = low - (page - Math.floor(page)) * tall, rise = ((n * b.step) / 48000 / 12) * tall * (how & 1 ? -1 : how & 8 ? 0.35 : 1), X = at(Math.max(a, b.first)), Z = at(a + n) - 1.5;
        g.globalAlpha = alpha; g.lineWidth = how & 2 ? fat * 0.6 : how & 4 ? fat * 1.7 : fat;
        g.setLineDash(how & 16 ? [4, 4] : []); g.beginPath(); g.moveTo(X, y); g.lineTo(Math.max(X + 1.5, Z), Math.max(high * 0.7, y - rise)); g.stroke();
      }
      g.setLineDash([]); g.globalAlpha = 1;
      const floor = low + (h - low) * 0.12, room = (h - low) * 0.42;
      for (const [a, n, src] of b.drawn.break) { const X = at(Math.max(a, b.first)); g.globalAlpha = 0.85; g.fillRect(X, floor + ((src % 8) / 8) * room * 0.6, Math.max(2, at(a + n) - X - 2), room * 0.4); }
      g.globalAlpha = 1; for (const [a, hit] of b.drawn.hits) { const size = hit === "kick" ? 1 : /snare|clap/.test(hit) ? 0.75 : 0.35; g.fillRect(at(a), floor + room - room * size, 3, room * size); }
      for (const [a, n, midi] of b.drawn.bass) { const X = at(Math.max(a, b.first)); g.fillRect(X, h - 6 - ((midi - 28) / 20) * (h - low) * 0.25, Math.max(2, at(a + n) - X - 1.5), 5); }
    }
    g.globalAlpha = 1; g.fillRect(x0 - 1.5, high * 0.62, 3, h - high * 0.62);
  }
  /** The evening from its beginning: how hot each bar was; and, thinner, how it is meant to go on. */
  way({ bars, frame, total }) {
    const { h: g } = this, [w, h] = fitted(this.line, g), long = Math.max(total, (bars.at(-1)?.f ?? 0) + (bars.at(-1)?.n ?? 0), 1);
    g.fillStyle = INK;
    for (const b of bars) { const X = (b.f / long) * w, tall = Math.max(2, b.heat * (h - 6)); g.globalAlpha = b.f <= frame ? 1 : 0.35; g.fillRect(X, h - tall, Math.max(1, (b.n / long) * w - 1), tall); }
    g.globalAlpha = 1; g.fillRect((frame / long) * w - 1.5, 0, 3, h);
    return long;
  }
}
