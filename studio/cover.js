// The sleeve. It is the record's own picture, or one made of the shapes of its songs; and it is cut as they
// are: whole while nothing is done, and with every song that is finished the knife has been over it once more.
import { random } from "../music/random.js";

const HOT = "#ff4f7b", DARK = "#1c0b2b", INK = "#f1edf4";
/** `art` a picture or nothing, `outlines` of the songs that are done, `done` 0 to 1 how much of the record that is. */
export function sleeve(canvas, { title, art, outlines, done }) {
  const size = 480, rand = random(`sleeve/${title}`), whole = new OffscreenCanvas(size, size), under = whole.getContext("2d"), pen = canvas.getContext("2d");
  canvas.width = canvas.height = size;
  if (art) { const side = Math.min(art.width, art.height); under.drawImage(art, (art.width - side) / 2, (art.height - side) / 2, side, side, 0, 0, size, size); } else {
    under.fillStyle = DARK; under.fillRect(0, 0, size, size);
    // Rings, as many as there may be songs; a song that is done has bent its own.
    for (let k = 0; k < 9; k++) {
      const shape = outlines[k % Math.max(1, outlines.length)], r = 46 + 26 * k, bends = 10 + 16 * rand();
      under.beginPath();
      for (let i = 0; i <= 180; i++) { const a = (i / 180) * 2 * Math.PI, much = r + (shape ? (shape[Math.floor((i / 181) * shape.length)] - 0.5) * bends : 0); under.lineTo(size / 2 + much * Math.cos(a), size / 2 + much * Math.sin(a)); }
      under.strokeStyle = k % 3 === 1 ? HOT : INK; under.globalAlpha = 0.35 + 0.6 * rand(); under.lineWidth = rand.pick(2, 3, 3, 9); under.stroke();
    }
    under.globalAlpha = 1;
  }
  pen.drawImage(whole, 0, 0);
  // The cuts are always the same ones; how many of them there are is what is done.
  const cuts = Array.from({ length: 26 }, () => ({ y: rand(), high: rand.between(0.012, 0.09), by: rand.between(-0.32, 0.32), again: rand.chance(0.35) ? rand.int(2, 6) : 1, hot: rand.chance(0.16) }));
  for (const { y, high, by, again, hot } of cuts.slice(0, Math.round(done * cuts.length))) {
    const h = Math.max(2, Math.round((high * size) / again)), from = Math.round(y * (size - h)), x = Math.round(by * size);
    // (One strip more than once, one under the other, is what a stutter looks like.)
    for (let k = 0; k < again; k++) {
      const to = from + k * h;
      pen.drawImage(whole, 0, from, size, h, x, to, size, h); pen.drawImage(whole, 0, from, size, h, x - Math.sign(x || 1) * size, to, size, h);
      if (hot) { pen.globalAlpha = 0.55; pen.globalCompositeOperation = "multiply"; pen.fillStyle = HOT; pen.fillRect(0, to, size, h); pen.globalAlpha = 1; pen.globalCompositeOperation = "source-over"; }
    }
  }
}
