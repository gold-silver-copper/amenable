// Where a text runs: in a worker of a frame without an origin (studio/sandbox.html). It is told commits, and says what they come to in numbers.
// It has no song: that lies where no text ever is.

import { played } from "./song.js";

/** How often it says that it is alive, in ms. */
const WORD = 300;

addEventListener("message", ({ data: { what, seed }, ports: [port] }) => {
  let spoke = 0;
  const alive = () => { const now = performance.now(); if (now - spoke > WORD) { spoke = now; port.postMessage({ alive: true }); } };
  try { alive(); port.postMessage(played(what, seed, alive)); }
  catch (e) { port.postMessage({ fault: String(e?.message ?? e), line: e?.row ?? null }); }
}, { once: true });
