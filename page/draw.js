// What is seen: who is cut where, a track's shape, and the family.
const ink = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();
/** A canvas as fine as the screen is, and its pen. */
function pen(canvas) { const { clientWidth: w, clientHeight: h } = canvas, dots = Math.min(2, devicePixelRatio || 1); if (canvas.width !== Math.round(w * dots) || canvas.height !== Math.round(h * dots)) { canvas.width = Math.round(w * dots); canvas.height = Math.round(h * dots); } const c = canvas.getContext("2d"); c.setTransform(dots, 0, 0, dots, 0, 0); c.clearRect(0, 0, w, h); return [c, w, h]; }
const HIGH = { roll: 0.55, stairs: 0.55, zoom: 0.5, back: 0.75, gate: 0.5, stagger: 0.6 };
/** Eight bars: a row each for drums, voice, band and bass. What is left as it was is one long piece; what is cut is in red. `at` is how far it has gone, 0 to 1. */
export function cuts(canvas, { rows, drop, beats }, at) {
  const [c, w, h] = pen(canvas), names = ["drums", "voice", "band", "bass"], high = h / 4;
  c.fillStyle = ink(canvas, "--line"); for (let b = 0; b <= beats; b += 4) c.fillRect(Math.round((b / beats) * (w - 1)), 0, 1, h);
  names.forEach((name, k) => { for (const [a, b, how] of rows[name]) { const tall = (high - 5) * (HIGH[how] ?? 1), x = a * w, y = k * high + 2 + (how === "stairs" ? (high - 5 - tall) * (1 - ((a * beats) % 1)) : (high - 5 - tall) / 2); c.fillStyle = how && how !== "moved" ? ink(canvas, "--fire") : how ? ink(canvas, "--dim") : ink(canvas, "--ink"); c.fillRect(x, y, Math.max(1, (b - a) * w - 1), tall); } });
  c.fillStyle = ink(canvas, "--fire"); c.fillRect(drop * w - 1, 0, 2, h);
  if (at !== null) { c.fillStyle = ink(canvas, "--ink"); c.fillRect(at * w - 1, 0, 3, h); }
}
export function shape(canvas, { shape: s, scenes, seconds }, at) {
  const [c, w, h] = pen(canvas), top = Math.max(...s) || 1, dark = ink(canvas, "--ink"), dim = ink(canvas, "--line"), fire = ink(canvas, "--fire");
  for (let x = 0; x < w; x += 3) { const t = x / w, v = s[Math.min(s.length - 1, Math.floor(t * s.length))] / top, drop = scenes.find((q) => t * seconds < q.to)?.kind === "drop"; c.fillStyle = t < at ? (drop ? fire : dark) : drop ? ink(canvas, "--dim") : dim; const y = Math.max(2, v * (h - 6)); c.fillRect(x, (h - y) / 2, 2, y); }
  c.fillStyle = dark; c.fillRect(at * w - 1, 0, 2, h);
}
const NS = "http://www.w3.org/2000/svg", el = (name, more) => { const e = document.createElementNS(NS, name); for (const k in more) e.setAttribute(k, more[k]); return e; };
/** The family: a column a litter, a line from each to whom it comes of. `pick(id)` when one is pressed. */
export function family(box, litters, all, heard, pick) {
  const [dx, dy, r] = [74, 34, 9], where = new Map(), high = Math.max(...litters.map((l) => l.length)) * dy + 14, svg = el("svg", { width: litters.length * dx + 20, height: high, role: "group", "aria-label": "The family" });
  litters.forEach((ids, g) => ids.forEach((id, i) => where.set(id, [20 + g * dx, 20 + i * dy])));
  for (const [id, [x, y]] of where) for (const p of all.get(id).from) if (where.has(p)) { const [a, b] = where.get(p); svg.append(el("path", { d: `M${a + r} ${b}C${(a + x) / 2} ${b} ${(a + x) / 2} ${y} ${x - r} ${y}`, class: id === heard || all.get(id).kept ? "on" : "" })); }
  for (const [id, [x, y]] of where) {
    const p = all.get(id), g = el("g", { role: "button", tabindex: "0", class: `${p.kept ? "kept" : p.out ? "out" : ""} ${id === heard ? "heard" : ""}`, "aria-label": `Number ${id}, ${p.name}${p.kept ? ", kept" : p.out ? ", thrown out" : ""}` }), t = el("title", {}); t.textContent = `${id}: ${p.name}`;
    g.append(t, el("circle", { cx: x, cy: y, r })); g.addEventListener("click", () => pick(id)); g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); pick(id); } }); svg.append(g);
  }
  const at = box.scrollLeft + box.clientWidth >= box.scrollWidth - 80; box.replaceChildren(svg); if (at) box.scrollLeft = box.scrollWidth;
}
