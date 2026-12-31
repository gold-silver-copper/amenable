// What has to be true on the last yard: that nothing is ever missing, whatever comes late.
import assert from "node:assert/strict";
import { test } from "node:test";

let Out; globalThis.AudioWorkletProcessor = class { constructor() { this.port = { postMessage() {} }; } }; globalThis.registerProcessor = (_, c) => { Out = c; }; globalThis.currentTime = 0;
await import("../../show/worklet.js");
const piece = (show, at, n, f) => { const l = Float32Array.from({ length: n }, (_, i) => f(at + i)); return { show, at, l, r: l.slice() }; }, plays = (o, blocks) => { const all = []; for (let i = 0; i < blocks; i++) { const L = new Float32Array(128), R = new Float32Array(128); o.process([], [[L, R]]); all.push(...L); } return all; }, one = (f) => 0.3 * Math.sin(f / 30), two = (f) => 0.3 * Math.cos(f / 20);
const step = (x) => x.slice(1).reduce((m, y, i) => Math.max(m, Math.abs(y - x[i])), 0);

test("what is new takes over on its frame, and what was before is not touched", () => { const o = new Out(); o.takes({ begin: 0, show: 1 }); for (let k = 0; k < 10; k++) o.takes(piece(1, 2400 * k, 2400, one)); plays(o, 10); for (let k = 0; k < 5; k++) o.takes(piece(1, 5120 + 2400 * k, 2400, two)); const x = plays(o, 60); assert.ok(Math.abs(x[3000] - one(4280)) < 1e-6); assert.ok(Math.abs(x[5000] - two(6280)) < 1e-6); assert.equal(o.gaps, 0); });
test("if the new comes late, or stops coming, the old goes on: there is no hole and no step", () => { const o = new Out(); o.takes({ begin: 0, show: 1 }); for (let k = 0; k < 10; k++) o.takes(piece(1, 2400 * k, 2400, one)); plays(o, 40); o.takes(piece(1, 3840, 2400, two)); o.takes(piece(1, 6240, 2400, two)); const x = plays(o, 100); assert.equal(o.gaps, 0); assert.ok(Math.abs(x[10000 - 5120] - one(10000)) < 1e-3); assert.ok(step(x) < 0.05, `${step(x)}`); });
test("what was sent before one went elsewhere is not played", () => { const o = new Out(); o.takes({ begin: 0, show: 1 }); o.takes({ begin: 9600, show: 2 }); o.takes(piece(1, 0, 2400, one)); assert.ok(plays(o, 4).every((y) => y === 0)); assert.equal(o.gaps, 0); for (let k = 0; k < 7; k++) o.takes(piece(2, 9600 + 2400 * k, 2400, two)); const x = plays(o, 10); assert.ok(Math.abs(x[1000] - two(10600)) < 1e-6); });
