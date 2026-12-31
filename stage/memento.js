// So that a performance can be taken back to a beat it has gone past: what everything that sounds is at, kept, and put back into the
// very same things. (They are not copied, for a copy is a stranger to whoever has been running the first: and slow.)

const still = new WeakSet();
/** Marks what never changes: recordings, strokes, the numbers of a kit. It is not looked into. */
export const stays = (x) => { still.add(x); return x; };

/** Remembers all that can be reached from `root`. What it gives puts everything back to how it is now, as often as it is called. */
export function memento(root) {
  const seen = new Set(), sounds = [], lists = [], things = [], ways = [root];
  for (let x; ways.length;) {
    x = ways.pop();
    if (typeof x !== "object" || x === null || still.has(x) || seen.has(x)) continue;
    seen.add(x);
    if (ArrayBuffer.isView(x)) sounds.push([x, x.slice()]);
    else if (Array.isArray(x)) { const was = x.slice(); lists.push([x, was]); for (const y of was) if (typeof y === "object") ways.push(y); }
    else if (x instanceof Map) throw new TypeError("a map cannot be put back");
    else { const keys = Object.keys(x), was = keys.map((k) => x[k]); things.push([x, keys, was]); for (const y of was) if (typeof y === "object") ways.push(y); }
  }
  return () => {
    for (const [x, was] of sounds) x.set(was);
    for (const [x, was] of lists) { x.length = was.length; for (let i = 0; i < was.length; i++) x[i] = was[i]; }
    for (const [x, keys, was] of things) for (let i = 0; i < keys.length; i++) x[keys[i]] = was[i];
  };
}
