// The net (net/band.js) in Node, for the tests: the same net and the same engine, by the door that engine has for Node (npm install --no-save onnxruntime-web@1.31.1).
import { readFileSync } from "node:fs";
import { cpus } from "node:os";
import * as ort from "onnxruntime-web";
import { GRAIN, apart } from "../net/parts.js";

export async function net(file = new URL("../models/scnet-small.onnx", import.meta.url), threads = Math.min(8, cpus().length)) {
  ort.env.wasm.numThreads = threads;
  const one = await ort.InferenceSession.create(new Uint8Array(readFileSync(file)), { executionProviders: ["wasm"], graphOptimizationLevel: "all" }), [input] = one.inputNames, [output] = one.outputNames;
  return async (spec) => (await one.run({ [input]: new ort.Tensor("float32", spec, [1, 4, 2049, 476]) }))[output].data;
}
/** Its voice and drums as `remix` takes them. */
export async function partsOf(track, run, tell) {
  const { vl, vr, dl, dr } = await apart(track, run, tell), plain = (x) => Float32Array.from(x, (y) => y * GRAIN);
  return { voice: { l: plain(vl), r: plain(vr) }, drums: { l: plain(dl), r: plain(dr) } };
}
