// The program as it is being written: who is in it, how each row is laid out, and which small words of its own it needs. What is taken out and put in is
// always a whole somebody; the text is written anew from that each time, and a page finds out by itself which letters are other.

import { WIDE } from "../ghost/commits.js";

/** What a program may define for itself, as it is written; `$` is the name it goes by here. */
const HELPS = {
  cut: "const $ = (at, times = 4) =>\n  slice(at, { times })",
  back: "const $ = (at, long = 1) =>\n  slice(at, { back: true, long })",
  stairs: "const $ = (at, climb = 12) =>\n  slice(at, { times: 8, climb, long: 2 })",
  half: "const $ = at =>\n  slice(at, { slow: 2, long: 2 })",
  rust: "const $ = at =>\n  slice(at, { crush: 14, long: 2 })",
  down: "const $ = (at, long = 1) =>\n  slice(at, { up: -12, long })",
};
/** Names for them: each remix has one hand, and he calls things what he calls them. */
export const TONGUES = [
  { cut: "cut", back: "back", stairs: "stairs", half: "half", rust: "rust", down: "under" },
  { cut: "snip", back: "flip", stairs: "climb", half: "wade", rust: "crumble", down: "sink" },
  { cut: "chop", back: "turn", stairs: "ladder", half: "drag", rust: "gravel", down: "cellar" },
  { cut: "rip", back: "unsay", stairs: "tear", half: "mud", rust: "burn", down: "floor" },
  { cut: "stut", back: "mirror", stairs: "rise", half: "slowly", rust: "scrape", down: "deep" },
  { cut: "peck", back: "undo", stairs: "hop", half: "yawn", rust: "chew", down: "duck" },
  { cut: "tick", back: "rewind", stairs: "spiral", half: "syrup", rust: "hiss", down: "basement" },
];

/** Things in a row, or each on one of its own if they do not fit. */
export function call(how, args, indent = 2) {
  const pad = " ".repeat(indent), one = `${pad}${how}(${args.join(", ")})`;
  if (one.length <= WIDE && !one.includes("\n") && args.length <= 3) return one;
  return `${pad}${how}(\n${args.map((a) => `${wrapped(a, indent + 2)},`).join("\n")}\n${pad})`;
}
/** A row that is too long, broken at the commas of its first list. */
function wrapped(text, indent) {
  const pad = " ".repeat(indent), list = text.indexOf("[");
  if (text.includes("\n") || pad.length + text.length + 1 <= WIDE || list < 0) return pad + text;
  const under = " ".repeat(Math.min(indent + list + 1, indent + 10)), parts = [], out = [];
  let depth = 0, own = -1, from = 0;
  for (let i = 0; i < text.length; i++) {
    if ("([{".includes(text[i])) { depth++; if (i === list) own = depth; }
    else if (")]}".includes(text[i])) depth--;
    else if (text[i] === "," && depth === own) { parts.push(text.slice(from, i + 1)); from = i + 1; }
  }
  parts.push(text.slice(from));
  let row = pad;
  for (const p of parts) { if (row.trim() && row.length + p.length + 1 > WIDE) { out.push(row); row = under + p.trimStart(); } else row += p; }
  return [...out, row].join("\n");
}

export class Sheet {
  constructor({ title, tongue, head, places }) {
    /** `head` are the first constants, by name; `places` the bars that have a name, `{ hook: [33, "0:52"] }`. */
    Object.assign(this, { title, tongue, head, places, voices: new Map(), way: null, hush: 0 });
  }
  /** Somebody comes in, or is changed: `{ name, make, calls: [[how, ...args]], defs }`. */
  put(id, voice) { this.voices.set(id, { on: true, calls: [], defs: [], ...this.voices.get(id), ...voice }); return this; }
  has(id) { return this.voices.get(id)?.on === true; }
  /** One of his calls anew, or taken away. */
  turn(id, how, ...args) { const v = this.voices.get(id); if (!v) return this; const calls = v.calls.filter(([h]) => h !== how); if (args.length) { const at = v.calls.findIndex(([h]) => h === how); calls.splice(at < 0 ? calls.length : at, 0, [how, ...args]); } v.calls = calls; return this; }
  off(...ids) { for (const id of ids) if (this.voices.has(id)) this.voices.get(id).on = false; return this; }
  on(...ids) { for (const id of ids) if (this.voices.has(id)) this.voices.get(id).on = true; return this; }
  only(...ids) { for (const [id, v] of this.voices) v.on = ids.includes(id); return this; }
  /** Out of the text altogether. */
  gone(...ids) { for (const id of ids) this.voices.delete(id); return this; }
  text() {
    const { tongue, voices, way, hush, head } = this, out = [];
    const written = [...voices.values()].map(({ name, make, calls, defs, on }) => {
      const one = `const ${name} = ${make}`, rows = [...defs, one.length > WIDE ? `const ${name} =\n  ${make.length + 2 > WIDE ? make.replace(", {", ",\n    {") : make}` : one, ...calls.map(([how, ...args]) => call(`.${how}`, args))];
      return { name, on, text: rows.join("\n") };
    });
    const all = written.map((w) => w.text).join("\n"), uses = (word) => new RegExp(`\\b${word}\\b`).test(all);
    out.push([`// ${this.title}`, ...Object.entries(head).filter(([, x]) => x !== null).map(([name, x]) => `const ${name} = ${x}`)].join("\n"));
    const named = Object.entries(this.places).filter(([name]) => uses(name)).map(([name, [bar, says]]) => { const row = `const ${name} = bar(${bar})`; return says ? `${row.padEnd(24)} // ${says}` : row; });
    if (way && uses("way")) named.push(wrapped(`const way = [${way.join(", ")}]`, 0));
    if (named.length) out.push(named.join("\n"));
    const helps = Object.entries(HELPS).filter(([does]) => new RegExp(`\\b${tongue[does]}\\(`).test(all)).map(([does, text]) => text.replace("$", tongue[does]));
    if (helps.length) out.push(helps.join("\n"));
    out.push(...written.map((w) => w.text));
    const rests = [...written.filter((w) => !w.on).map((w) => `${w.name}.stop()`), ...(hush ? [`hush(${hush})`] : [])];
    if (rests.length) out.push(rests.join("\n"));
    return out.join("\n\n");
  }
}
