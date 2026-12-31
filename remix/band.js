// The net at work, in a worker of its own: so that whoever asked can go on listening. It is told `{ id, l, r }`, a track at 48 kHz, says
// `{ id, part }` as it goes, and at last `{ id, vl, vr, dl, dr }` (parts.js), or `{ id, wrong }`. Told of another id, or of none, it leaves
// what it is at after the piece it has in hand, and says `{ id, stopped }`.
import { apart } from "./parts.js";

const beside = (path) => new URL(path, import.meta.url).href, LEFT = Symbol("left");
const door = new MessageChannel(), waiting = [];
door.port1.onmessage = () => waiting.shift()();
/** Lets whatever message has come be read. */
const breath = () => new Promise((done) => { waiting.push(done); door.port2.postMessage(0); });
let last = null, net = null;
onmessage = async ({ data }) => {
  const { id } = data;
  last = id;
  if (id === null) return;
  const still = async () => { await breath(); if (id !== last) throw LEFT; };
  try {
    postMessage({ id, part: 0 });
    const run = await (net ??= netOf(beside("../models/scnet-small.onnx")));
    const { vl, vr, dl, dr } = await apart(data, async (spec) => { await still(); return run(spec); }, (part) => postMessage({ id, part }));
    await still();
    postMessage({ id, vl, vr, dl, dr }, [vl.buffer, vr.buffer, dl.buffer, dr.buffer]);
  } catch (error) { postMessage(error === LEFT ? { id, stopped: true } : { id, wrong: String(error?.message ?? error) }); }
};
/** The net, ready to be run. (On several processors where a page may have them, which is where it is shut off from all others.) */
async function netOf(model) {
  // (Asked for only here: of a worker whose own imports fail, not every browser says so.)
  const ort = await import("../vendor/ort/ort.wasm.min.mjs");
  ort.env.wasm.wasmPaths = beside("../vendor/ort/");
  ort.env.wasm.numThreads = globalThis.crossOriginIsolated ? Math.max(1, Math.min(8, (navigator.hardwareConcurrency ?? 2) - 1)) : 1;
  const net = await ort.InferenceSession.create(model, { executionProviders: ["wasm"], graphOptimizationLevel: "all" }), [input] = net.inputNames, [output] = net.outputNames;
  return async (spec) => { const said = await net.run({ [input]: new ort.Tensor("float32", spec, [1, 4, 2049, 476]) }), { data } = said[output]; return data; };
}
