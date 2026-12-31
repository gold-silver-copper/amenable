// The score as it goes by: a stave for each player, notes with heads and the time they are held, strokes as crosses, and the recording's cuts as strips of tape.
const PAST = 0.22;

export class Score {
  constructor(canvas) { this.canvas = canvas; this.shown = null; this.rows = []; this.last = ""; }
  show(shown) {
    this.shown = shown; this.last = "";
    for (const lane of shown?.lanes ?? []) {
      lane.notes.sort((a, b) => a[0] - b[0]);
      const pitched = lane.notes.filter((n) => n.length === 3).map((n) => n[2]).filter((m) => m > 1), low = Math.min(...pitched), high = Math.max(...pitched);
      lane.pitched = pitched.length > 0; lane.low = low - 1; lane.span = Math.max(12, high - low + 2);
      // (The longest: so one knows how far back a note may begin that is still held.)
      lane.most = lane.notes.reduce((m, n) => Math.max(m, n[1] - n[0]), 0);
    }
  }
  /** Where the rows of the roster are, `[top, height]` in pixels of the canvas: each stave stands beside its player. */
  draw(second, rows, muted) {
    const { canvas, shown } = this, dots = Math.min(2, devicePixelRatio || 1), wide = canvas.clientWidth, tall = canvas.clientHeight, key = `${second.toFixed(3)} ${wide} ${tall} ${rows} ${[...muted]}`;
    if (!shown || !wide || key === this.last) return;
    this.last = key;
    if (canvas.width !== Math.round(wide * dots) || canvas.height !== Math.round(tall * dots)) { canvas.width = Math.round(wide * dots); canvas.height = Math.round(tall * dots); }
    const c = canvas.getContext("2d"), style = getComputedStyle(canvas), [ink, faint, red, tape] = ["--ink", "--faint", "--red", "--tape"].map((x) => style.getPropertyValue(x)), scale = Math.max(46, Math.min(130, wide / 7)), x = (t) => (t - second) * scale + wide * PAST, from = second - (wide * PAST) / scale, to = from + wide / scale;
    c.setTransform(dots, 0, 0, dots, 0, 0); c.clearRect(0, 0, wide, tall); c.lineWidth = 1;
    const bar = 240 / shown.bpm;
    c.strokeStyle = faint;
    for (let b = Math.max(0, Math.floor(from / bar)); b * bar < to; b++) { const p = Math.round(x(b * bar)) + 0.5; c.globalAlpha = b % 4 ? 0.35 : 0.9; c.beginPath(); c.moveTo(p, 0); c.lineTo(p, tall); c.stroke(); }
    c.globalAlpha = 1;
    shown.lanes.forEach((lane, i) => {
      const [top, height] = rows[i] ?? [], room = height - 10;
      if (top === undefined) return;
      const y = (m) => top + 5 + room * (1 - (m - lane.low) / lane.span), dim = muted.has(lane.seat) ? 0.18 : 1;
      c.strokeStyle = faint; c.globalAlpha = 0.6;
      if (lane.pitched && !lane.own) for (let k = 0; k < 5; k++) { const p = Math.round(top + 5 + (room * (k + 0.5)) / 5) + 0.5; c.beginPath(); c.moveTo(0, p); c.lineTo(wide, p); c.stroke(); }
      else { const p = Math.round(top + height / 2) + 0.5; c.beginPath(); c.moveTo(0, p); c.lineTo(wide, p); c.stroke(); }
      let a = 0, z = lane.notes.length;
      while (a < z) { const m = (a + z) >> 1; if (lane.notes[m][0] < from - lane.most) a = m + 1; else z = m; }
      for (; a < lane.notes.length && lane.notes[a][0] < to; a++) {
        const [s, e, m, back] = lane.notes[a];
        if (e < from) continue;
        const now = s <= second && second < e, p = x(s), w = Math.max(2, (e - s) * scale);
        c.globalAlpha = dim; c.fillStyle = c.strokeStyle = now ? red : lane.own ? tape : ink;
        if (lane.own) { c.globalAlpha = dim * (now ? 0.9 : 0.55); c.fillRect(p, top + 7, Math.max(1.5, w - 1.5), height - 14); if (back) { c.globalAlpha = dim; c.strokeStyle = ink; c.beginPath(); c.moveTo(p, top + 7); c.lineTo(p + w - 1.5, top + height - 7); c.stroke(); } } else if (back !== undefined) { c.globalAlpha = dim * (now ? 1 : 0.75); const h = 4 + (height - 18) * (0.35 + 0.65 * m); c.fillRect(p, top + (height - h) / 2, Math.max(1.5, w - 1.5), h); } else if (lane.pitched) { const q = y(m), r = Math.min(3.6, room / 7); c.beginPath(); c.ellipse(p + r, q, r * 1.25, r * 0.9, -0.35, 0, 7); c.fill(); if (w > 3 * r) { c.globalAlpha = dim * 0.55; c.fillRect(p + 2 * r, q - 1, w - 2 * r - 1, 2); } } else { const q = top + height - 7 - (height - 14) * m, r = 2.5; c.beginPath(); c.moveTo(p - r, q - r); c.lineTo(p + r, q + r); c.moveTo(p + r, q - r); c.lineTo(p - r, q + r); c.stroke(); }
      }
    });
    c.globalAlpha = 1; c.fillStyle = red; c.fillRect(Math.round(wide * PAST), 0, 1.5, tall);
  }
}
