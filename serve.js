// node serve.js [PORT] [--lan]: this folder, for a browser. With --lan it is
// there for a telephone too, over https with a certificate of its own (sound
// from a worklet needs one).
import { createServer } from "node:http";
import { createServer as secure } from "node:https";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".wasm": "application/wasm" };
const OPEN = /^(index\.html|style\.css|remix\.js|(music|players|engine|ghost|hear|write|studio|vendor|models)\/[\w./-]+)$/;
/** A page that has been told this cannot send anything anywhere but here, where nobody takes it. */
const SHUT = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src data:; media-src blob:; connect-src 'self'; frame-src 'self'";
/** And the frame in which code runs that anybody may have typed: it has no origin, it reaches nothing, and only there may text become a program. */
const CAGE = "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:";
/** Shut off from every other page: only so does a browser let one use several processors at once. */
const ALONE = { "cross-origin-opener-policy": "same-origin", "cross-origin-embedder-policy": "require-corp", "cross-origin-resource-policy": "same-origin" };
const NOT_ALONE = process.env.NOT_ALONE;

async function answer(request, response) {
  const path = normalize(decodeURIComponent(new URL(request.url, "http://x").pathname)).replace(/^\/+/, "") || "index.html";
  try {
    if (!OPEN.test(path) || path.includes("..")) throw new Error("not here");
    const body = await readFile(join(here, path));
    response.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream", "cache-control": "no-store", "content-security-policy": path === "studio/sandbox.html" ? CAGE : SHUT, ...(NOT_ALONE ? {} : ALONE), ...(path === "studio/sandbox.html" && { "cross-origin-resource-policy": "cross-origin" }) });
    response.end(body);
  } catch { response.writeHead(404).end("not here"); }
}

export function serve(port = 8080, lan = false) {
  if (!lan) return new Promise((done) => { const s = createServer(answer).listen(port, "127.0.0.1", () => done(s)); });
  const at = join(here, ".cert");
  if (!existsSync(join(at, "cert.pem"))) {
    mkdirSync(at, { recursive: true });
    execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "90", "-subj", "/CN=lantern", "-keyout", join(at, "key.pem"), "-out", join(at, "cert.pem")], { stdio: "ignore" });
  }
  const own = { key: readFileSync(join(at, "key.pem")), cert: readFileSync(join(at, "cert.pem")) };
  return new Promise((done) => { const s = secure(own, answer).listen(port, "0.0.0.0", () => done(s)); });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lan = process.argv.includes("--lan");
  const port = Number(process.argv.find((a) => /^\d+$/.test(a))) || 8080;
  await serve(port, lan);
  const all = lan ? Object.values(networkInterfaces()).flat().filter((i) => i.family === "IPv4" && !i.internal).map((i) => `https://${i.address}:${port}/`) : [`http://localhost:${port}/`];
  console.log(all.join("\n"));
}
