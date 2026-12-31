// node test/same-net.js A.onnx B.onnx: whether two copies of a net say the same of a song, and how long they take over it.
import { looked, sounded } from "../remix/parts.js";
import { Fft } from "../remix/fft.js";
import { net } from "./net.js";
import { song } from "./tracks.js";
const { l, r } = song({ bars: 8 }), fft = new Fft(4096), spec = looked(l.subarray(48000 * 2, 48000 * 2 + 485100), r.subarray(48000 * 2, 48000 * 2 + 485100), fft, new Float32Array(4 * 2049 * 476)), said = [];
// (There and back, with no net between: what comes out is what went in.)
{ const four = new Float32Array(16 * 2049 * 476); four.set(spec, 12 * 2049 * 476); const [a] = sounded(four, 3, fft); let worst = 0; for (let i = 0; i < 485100; i++) worst = Math.max(worst, Math.abs(a[i] - l[96000 + i])); console.log("there and back is out by", worst); }
for (const file of process.argv.slice(2)) { const run = await net(file), t = performance.now(); said.push(Float32Array.from(await run(spec))); console.log(file, ((performance.now() - t) / 1000).toFixed(1), "s for 11 s"); }
const [a, b] = said;
if (b) { let [e, d] = [0, 0]; for (let i = 0; i < a.length; i++) { e += a[i] ** 2; d += (a[i] - b[i]) ** 2; } console.log("alike to", (10 * Math.log10(e / d)).toFixed(1), "dB"); }
for (const [k, name] of ["drums", "bass", "other", "voice"].entries()) { const [x] = sounded(a, k, fft); let e = 0; for (const y of x) e += y * y; console.log(name, Math.sqrt(e / x.length).toFixed(4)); }
process.exit(0);
