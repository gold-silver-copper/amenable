// The map: every atom of the song as a small sign whose shape says what it is, alike by alike. Those that sound burn, and a thread runs from each to the next.

/** What the page calls them, in the order of KINDS (listen/atoms.js). */
export const CALLED = ["syllable", "held vowel", "breath", "kick", "snare", "hat", "tom", "crash", "note", "chord", "low note", "noise", "tail"];
const COLOURS = ["#d9331a", "#171a1c", "#2a55c9"], GROUND = "#dde1d9", GREY = "#a9aea4", LOVED = "#ffc400";

/** Draws one sign of a kind about a point, `s` large, `wide` times as long as high where it is one that lasts. */
export function sign(c, kind, x, y, s, wide = 1) {
  c.beginPath();
  switch (kind) {
    case 0: c.moveTo(x - s, y + s * 0.7); c.quadraticCurveTo(x - s * 0.6, y - s, x + s, y - s * 0.5); c.quadraticCurveTo(x + s * 0.5, y + s * 0.8, x - s, y + s * 0.7); break;
    case 1: c.roundRect(x - s * wide, y - s * 0.55, 2 * s * wide, s * 1.1, s * 0.55); break;
    case 2: for (const [a, b] of [[-0.9, 0.2], [0, -0.5], [0.9, 0.2]]) { c.moveTo(x + a * s + s * 0.3, y + b * s); c.arc(x + a * s, y + b * s, s * 0.3, 0, 7); } break;
    case 3: c.arc(x, y, s * 1.15, 0, 7); break;
    case 4: c.rect(x - s, y - s * 0.32, 2 * s, s * 0.64); c.rect(x - s * 0.32, y - s, s * 0.64, 2 * s); break;
    case 5: c.moveTo(x, y - s); c.lineTo(x + s * 0.55, y + s * 0.8); c.lineTo(x - s * 0.55, y + s * 0.8); c.closePath(); break;
    case 6: c.arc(x, y, s, 0, Math.PI); c.closePath(); break;
    case 7: for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8, q = k % 2 ? 0.45 : 1.25; c[k ? "lineTo" : "moveTo"](x + Math.cos(a) * s * q, y + Math.sin(a) * s * q); } c.closePath(); break;
    case 8: c.moveTo(x, y - s); c.lineTo(x + s, y); c.lineTo(x, y + s); c.lineTo(x - s, y); c.closePath(); break;
    case 9: for (const k of [-1, 0, 1]) c.rect(x - s, y + k * s * 0.72 - s * 0.22, 2 * s, s * 0.44); break;
    case 10: c.rect(x - s * wide, y - s * 0.75, 2 * s * wide, s * 1.5); break;
    case 11: for (const [a, b] of [[-0.8, -0.8], [0.6, -0.5], [-0.2, 0.1], [0.9, 0.7], [-0.7, 0.8]]) c.rect(x + a * s - s * 0.22, y + b * s - s * 0.22, s * 0.44, s * 0.44); break;
    default: c.moveTo(x - s, y - s * 0.6); c.lineTo(x + 1.6 * s, y); c.lineTo(x - s, y + s * 0.6); c.closePath();
  }
}

export class Atlas {
  /** `over` is a canvas that hears the hand; `told(id, how)` is called when an atom is chosen. */
  constructor(canvas, told) {
    Object.assign(this, { canvas, told, c: canvas.getContext("2d"), still: document.createElement("canvas"), atoms: null, chosen: -1, only: -1, ban: new Set(), favour: new Set(), burning: new Map(), thread: [], view: { x: 0.5, y: 0.5, k: 1 }, stale: true, calm: matchMedia("(prefers-reduced-motion: reduce)") });
    new ResizeObserver(() => this.fit()).observe(canvas);
    this.hands(); this.fit();
  }
  fit() {
    const { canvas, still } = this, dots = Math.min(2, devicePixelRatio || 1), { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    this.w = width; this.h = height; this.dots = dots;
    for (const x of [canvas, still]) { x.width = Math.round(width * dots); x.height = Math.round(height * dots); }
    this.draw(true);
  }
  shows(atoms, { ban, favour }) { this.atoms = atoms; this.ban = ban; this.favour = favour; this.chosen = this.only = -1; this.burning.clear(); this.thread = []; this.view = { x: 0.5, y: 0.5, k: 1 }; this.draw(true); }
  /** Where an atom is on the canvas. */
  place(i) {
    const { atoms, view: { x, y, k }, w, h } = this, edge = Math.min(34, w * 0.06), low = Math.min(70, h * 0.12);
    return [w / 2 + (atoms.x[i] - x) * k * (w - 2 * edge), (h - low) / 2 + 8 + (atoms.y[i] - y) * k * (h - 2 * edge - low)];
  }
  size(i) { const { atoms, view, w } = this; return Math.max(2, Math.min(9, (w < 600 ? 2.6 : 3.7) * (1 + (atoms.loud[i] + 26) * 0.03) * view.k ** 0.55 * Math.min(1.5, Math.max(0.75, 48 / Math.sqrt(atoms.count))))); }
  wide(i) { return Math.min(3.4, Math.max(1, this.atoms.long[i] * 4)); }
  draw(all = false) {
    this.stale ||= all;
    if (this.asked) return;
    this.asked = requestAnimationFrame(() => { this.asked = 0; this.paint(); });
  }
  paint() {
    const { c, still, atoms, dots, w, h, ban, favour, only, chosen, burning, thread } = this;
    if (!w) return;
    if (this.stale) {
      const s = still.getContext("2d");
      s.setTransform(dots, 0, 0, dots, 0, 0); s.fillStyle = GROUND; s.fillRect(0, 0, w, h);
      for (let i = 0; i < (atoms?.count ?? 0); i++) {
        const [x, y] = this.place(i);
        if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
        const kind = atoms.kind[i], z = this.size(i), faded = only >= 0 && only !== kind;
        s.globalAlpha = faded ? 0.12 : ban.has(i) ? 0.9 : 0.62;
        if (favour.has(i)) { s.fillStyle = LOVED; s.beginPath(); s.arc(x, y, z + 5, 0, 7); s.fill(); s.globalAlpha = 1; }
        sign(s, kind, x, y, z, this.wide(i));
        if (ban.has(i)) { s.strokeStyle = GREY; s.lineWidth = 1; s.stroke(); s.beginPath(); s.moveTo(x - z - 3, y + z + 3); s.lineTo(x + z + 3, y - z - 3); s.stroke(); } else { s.fillStyle = COLOURS[atoms.part[i]]; s.fill(); }
      }
      s.globalAlpha = 1; this.stale = false;
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(still, 0, 0); c.setTransform(dots, 0, 0, dots, 0, 0);
    if (!atoms) return;
    if (thread.length > 1 && !this.calm.matches) {
      for (let k = 1; k < thread.length; k++) { const [a, b] = [this.place(thread[k - 1]), this.place(thread[k])]; c.globalAlpha = (0.75 * k) / thread.length; c.strokeStyle = COLOURS[atoms.part[thread[k]]]; c.lineWidth = 1.4; c.beginPath(); c.moveTo(...a); c.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.16 * Math.abs(b[0] - a[0]), ...b); c.stroke(); }
      c.globalAlpha = 1;
    }
    for (const [i, heat] of burning) {
      const [x, y] = this.place(i), z = this.size(i) * (1.5 + (this.calm.matches ? 0.4 : 1.3 * heat));
      c.fillStyle = GROUND; c.globalAlpha = 0.85; c.beginPath(); c.arc(x, y, z * 1.7, 0, 7); c.fill();
      c.globalAlpha = 0.35 + 0.65 * heat; c.fillStyle = COLOURS[atoms.part[i]]; sign(c, atoms.kind[i], x, y, z, this.wide(i)); c.fill(); c.globalAlpha = 1;
    }
    if (chosen >= 0) { const [x, y] = this.place(chosen), z = this.size(chosen) + 8; c.strokeStyle = COLOURS[1]; c.lineWidth = 2; c.beginPath(); c.arc(x, y, z, 0, 7); c.stroke(); }
  }
  /** Which sound now, `Map` of each to how fresh it is, and the last few that led there. */
  burns(burning, thread) { this.burning = burning; this.thread = thread; this.draw(); }
  /** The atom nearest to a place, or -1. */
  near(x, y, most = 26) {
    let [best, at] = [most * most, -1];
    for (let i = 0; i < (this.atoms?.count ?? 0); i++) { if (this.only >= 0 && this.atoms.kind[i] !== this.only) continue; const [a, b] = this.place(i), d = (a - x) ** 2 + (b - y) ** 2; if (d < best) { best = d; at = i; } }
    return at;
  }
  choose(i, how = "hear") {
    this.chosen = i;
    // (One that lies outside is brought into sight.)
    if (i >= 0) { const [x, y] = this.place(i); if (x < 10 || y < 10 || x > this.w - 10 || y > this.h - 70) { this.view.x = this.atoms.x[i]; this.view.y = this.atoms.y[i]; this.stale = true; } }
    this.draw(); this.told(i, how);
  }
  /** On to the next one that way, for who has no mouse. */
  walk(dx, dy) {
    if (!this.atoms?.count) return;
    if (this.chosen < 0) { this.choose(this.near(this.w / 2, this.h / 2, 1e5)); return; }
    const [x, y] = this.place(this.chosen);
    let [best, at] = [Infinity, -1];
    for (let i = 0; i < this.atoms.count; i++) { if (i === this.chosen || (this.only >= 0 && this.atoms.kind[i] !== this.only)) continue; const [a, b] = this.place(i), on = (a - x) * dx + (b - y) * dy, off = Math.abs((a - x) * dy - (b - y) * dx); if (on < 3) continue; const d = on + 2.5 * off; if (d < best) { best = d; at = i; } }
    if (at >= 0) this.choose(at);
  }
  zoom(by, x = this.w / 2, y = this.h / 2) {
    const { view, w, h } = this, k = Math.min(12, Math.max(1, view.k * by)), edge = Math.min(34, w * 0.06), low = Math.min(70, h * 0.12), dx = (x - w / 2) / (w - 2 * edge), dy = (y - (h - low) / 2 - 8) / (h - 2 * edge - low);
    // (What is under the finger stays under it.)
    view.x += dx / view.k - dx / k; view.y += dy / view.k - dy / k; view.k = k; this.held(); this.draw(true);
  }
  held() { const { view } = this, r = 0.5 / view.k; view.x = Math.min(1 - r, Math.max(r, view.x)); view.y = Math.min(1 - r, Math.max(r, view.y)); }
  hands() {
    const { canvas } = this, down = new Map();
    let moved = 0, apart = 0;
    const at = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); down.set(e.pointerId, at(e)); if (down.size === 1) moved = 0; apart = 0; });
    canvas.addEventListener("pointermove", (e) => {
      const now = at(e), was = down.get(e.pointerId);
      if (!was) { canvas.style.cursor = this.near(...now, 14) >= 0 ? "pointer" : this.view.k > 1 ? "grab" : "default"; return; }
      down.set(e.pointerId, now);
      if (down.size === 2) { const [a, b] = [...down.values()], far = Math.hypot(a[0] - b[0], a[1] - b[1]); if (apart) this.zoom(far / apart, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); apart = far; moved = 99; return; }
      moved += Math.hypot(now[0] - was[0], now[1] - was[1]);
      if (moved > 6 && this.view.k > 1) { this.view.x -= (now[0] - was[0]) / this.view.k / this.w; this.view.y -= (now[1] - was[1]) / this.view.k / this.h; this.held(); this.draw(true); }
    });
    const up = (e) => { const was = down.get(e.pointerId); down.delete(e.pointerId); if (was && moved <= 6 && e.type === "pointerup" && !down.size) { const i = this.near(...was); this.choose(i); } };
    canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("wheel", (e) => { if (!this.atoms) return; e.preventDefault(); this.zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.002)), ...at(e)); }, { passive: false });
    canvas.addEventListener("keydown", (e) => {
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (way) this.walk(...way); else if (e.key === "+" || e.key === "=") this.zoom(1.5); else if (e.key === "-") this.zoom(1 / 1.5); else if (e.key === "Enter" && this.chosen >= 0) this.told(this.chosen, "hear"); else return;
      e.preventDefault(); e.stopPropagation();
    });
  }
}
