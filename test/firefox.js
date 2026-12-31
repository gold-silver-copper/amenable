// A Firefox to drive, by WebDriver BiDi: no window, no sound, a profile of its own.
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

export async function firefox({ prefix = [], prefs = {} } = {}) {
  const profile = mkdtempSync(join(tmpdir(), "lantern-"));
  const all = {
    "media.volume_scale": "0.0", "media.autoplay.default": 0, "browser.shell.checkDefaultBrowser": false,
    "datareporting.policy.dataSubmissionEnabled": false, "toolkit.telemetry.reportingpolicy.firstRun": false,
    "browser.aboutwelcome.enabled": false, "app.update.enabled": false, "remote.active-protocols": 1, ...prefs,
  };
  writeFileSync(join(profile, "user.js"), Object.entries(all).map(([k, v]) => `user_pref(${JSON.stringify(k)}, ${JSON.stringify(v)});`).join("\n"));
  const [program, ...first] = [...prefix, "firefox"];
  const child = spawn(program, [...first, "--headless", "--no-remote", "--profile", profile, "--remote-debugging-port", "0", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const url = await new Promise((done, no) => {
    let said = "";
    child.stderr.on("data", (d) => { said += d; const m = /WebDriver BiDi listening on (ws:\S+)/.exec(said); if (m) done(m[1]); });
    child.on("exit", () => no(new Error(`firefox ended: ${said.slice(-500)}`)));
    setTimeout(() => no(new Error(`firefox did not answer: ${said.slice(-500)}`)), 60000).unref();
  });
  const waiting = new Map(), log = [], drops = [];
  let id = 0, socket = null, session = null, over = false;
  /** Opens the line to it; or opens it again, to the same pages, when it is cut. Who waited for an answer then is told that there will be none. */
  const connect = async () => {
    let line = null, why = "";
    // (It may not have noticed yet that the last one is gone.)
    for (let tries = 0; !line; tries++) {
      const next = new WebSocket(`${url}/session${session ? `/${session}` : ""}`);
      if (await new Promise((done) => { next.onopen = () => done(true); next.onerror = (e) => { why = e.message || String(e.error ?? e.type); done(false); }; })) line = next;
      else if (tries > 20) throw new Error(`firefox takes no line: ${why}; the last was cut: ${drops.at(-1)}`);
      else await new Promise((done) => setTimeout(done, 500));
    }
    why = "";
    line.onerror = (e) => { why = e.message || String(e.error ?? e.type); };
    line.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (m.type === "event") { if (m.method === "log.entryAdded") log.push(`${m.params.level}: ${m.params.text}`); return; }
      const [done, no] = waiting.get(m.id) ?? [];
      waiting.delete(m.id);
      m.type === "error" ? no?.(new Error(`${m.error}: ${m.message}`)) : done?.(m.result);
    };
    line.onclose = ({ code, reason }) => {
      if (over) return;
      drops.push(`${code} ${reason} ${why}`.trim());
      console.log(`  ${new Date().toISOString().slice(11, 23)} the line to firefox was cut: ${drops.at(-1)}`);
      socket = connect(); socket.catch(() => {});
      for (const [, no] of waiting.values()) no(new Error(`the line to firefox was cut: ${drops.at(-1)}`));
      waiting.clear();
    };
    return line;
  };
  socket = connect();
  const send = async (method, params = {}) => {
    const line = await socket;
    return new Promise((done, no) => {
      const own = ++id, late = setTimeout(() => { waiting.delete(own); no(new Error(`firefox has not answered ${method} for a minute`)); }, 60000);
      waiting.set(own, [(x) => { clearTimeout(late); done(x); }, (x) => { clearTimeout(late); no(x); }]);
      line.send(JSON.stringify({ id: own, method, params }));
    });
  };
  session = (await send("session.new", { capabilities: {} })).sessionId;
  await send("session.subscribe", { events: ["log.entryAdded"] });
  const { contexts: [{ context }] } = await send("browsingContext.getTree");
  return {
    log,
    /** Why the line to it was cut, each time it was. */
    drops,
    go: (to) => send("browsingContext.navigate", { context, url: to, wait: "complete" }),
    /** Runs a function in the page, as after a click, and gives what it gives. */
    async run(f, ...args) {
      const r = await send("script.callFunction", {
        functionDeclaration: `async () => JSON.stringify(await (${f})(...${JSON.stringify(args)}))`,
        target: { context }, awaitPromise: true, userActivation: true,
      });
      if (r.type === "exception") throw new Error(r.exceptionDetails.text);
      return r.result.type === "string" ? JSON.parse(r.result.value) : undefined;
    },
    /** Has a function run in each page before anything of its own, until what this gives is called. */
    async first(f) {
      const { script } = await send("script.addPreloadScript", { functionDeclaration: String(f) });
      return () => send("script.removePreloadScript", { script });
    },
    /** The page as large as this, and so many dots to each of its pixels. */
    viewport: (width, height, dots = 1) => send("browsingContext.setViewport", { context, viewport: { width, height }, devicePixelRatio: dots }),
    /** What is seen of the page, as a PNG in letters. */
    shot: async () => (await send("browsingContext.captureScreenshot", { context })).data,
    async picture(file, width = 1280, height = 800) {
      await send("browsingContext.setViewport", { context, viewport: { width, height } });
      await new Promise((r) => setTimeout(r, 300));
      const { data } = await send("browsingContext.captureScreenshot", { context });
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(data, "base64"));
    },
    async close() {
      const gone = new Promise((done) => child.once("exit", done));
      over = true;
      await send("browser.close").catch(() => child.kill());
      const late = setTimeout(() => child.kill("SIGKILL"), 20000);
      await gone;
      clearTimeout(late);
      rmSync(profile, { recursive: true, force: true });
    },
  };
}
