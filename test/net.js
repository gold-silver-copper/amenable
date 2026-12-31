// The net (remix/band.js) in Node, for the tests: the same files, the same numbers.
import { readFileSync } from "node:fs";
import { cpus } from "node:os";
import * as ort from "../vendor/ort/ort.wasm.min.mjs";
import { GRAIN, apart } from "../remix/parts.js";

export async function net(file = new URL("../models/scnet-small.onnx", import.meta.url), threads = Math.min(8, cpus().length)) {
  ort.env.wasm.numThreads = threads;
  // (Node fetches nothing from a disk.)
  ort.env.wasm.wasmBinary = readFileSync(new URL("../vendor/ort/ort-wasm-simd-threaded.wasm", import.meta.url));
  const one = await ort.InferenceSession.create(new Uint8Array(readFileSync(file)), { executionProviders: ["wasm"], graphOptimizationLevel: "all" }), [input] = one.inputNames, [output] = one.outputNames;
  return async (spec) => (await one.run({ [input]: new ort.Tensor("float32", spec, [1, 4, 2049, 476]) }))[output].data;
}
/** What `told` (remix/stems.js) is given. */
export const partsOf = async (track, run, tell) => ({ ...(await apart(track, run, tell)), grain: GRAIN });
