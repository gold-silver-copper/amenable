// The form of a remix, by a grammar: a plot is a row of scenes, some of which can be told in other ways, and so no two go alike. All come back to the hook.

/** What scenes there are: `heat`, how loud and full it is, 0 to 1; `of`, which part of the song it is made from. */
export const SCENES = {
  open: { heat: 0.22, of: "hook" }, lift: { heat: 0.5, of: "hook" }, hook: { heat: 1, of: "hook" }, talk: { heat: 0.92, of: "hook" }, tear: { heat: 1, of: "other" },
  tune: { heat: 0.72, of: "other" }, half: { heat: 0.82, of: "verse" }, breath: { heat: 0.12, of: "verse" }, sprint: { heat: 1, of: "hook" }, out: { heat: 0.2, of: "hook" },
};

/** Whole plots: scenes and their bars. */
const PLOTS = {
  "straight up": "open:8 lift:4 HOOK:16 talk:8 QUIET:8 lift:4 hook:8 tear:8 half:8 lift:2 HOOK:16 out:4",
  "in the middle of it": "hook:8 tear:8 QUIET:8 tune:8 lift:4 HOOK:16 half:8 lift:4 sprint:8 hook:8 out:4",
  "a slow burn": "open:8 tune:8 talk:8 lift:4 HOOK:16 breath:4 half:8 lift:4 hook:8 tear:8 hook:8 out:4",
  "twice fooled": "open:4 lift:4 breath:4 lift:2 HOOK:16 half:8 lift:2 breath:4 sprint:8 talk:8 QUIET:8 lift:4 HOOK:16 out:4",
  "trap door": "half:8 lift:4 hook:8 half:4 tear:8 QUIET:8 lift:4 HOOK:16 tune:8 lift:2 sprint:4 hook:8 out:4",
  "scraps": "tear:4 hook:8 breath:4 talk:8 sprint:4 tune:8 tear:4 QUIET:8 lift:4 HOOK:16 tear:4 half:4 hook:8 out:4",
  "a duet": "open:4 talk:8 lift:2 HOOK:16 tune:8 QUIET:8 talk:8 lift:4 sprint:4 HOOK:16 out:4",
  "downhill": "breath:8 lift:4 sprint:8 hook:8 half:8 breath:4 lift:4 HOOK:16 tune:8 lift:2 tear:8 hook:8 out:4",
};
export const NAMED = Object.keys(PLOTS);
/** How what is written large may be told. */
const TOLD = {
  HOOK: ["hook:16", "hook:8 talk:8", "hook:12 tear:4", "hook:8 tear:4 hook:4", "hook:8 sprint:4 hook:4"],
  QUIET: ["breath:8", "breath:4 tune:4 breath:4", "breath:12", "breath:8"],
};
/** The ways in which some scenes go; none comes again before the others have been. */
const WAYS = {
  lift: ["stairs", "opens", "zoom", "vanish", "drums"], open: ["worn", "words", "far"], out: ["stop", "worn", "alone"], breath: ["alone", "cloud", "held"],
};

/** Deals from a list so that nothing comes twice before all else has been. */
export function bag(rand, all) {
  let left = [], last = null;
  return () => {
    if (!left.length) { left = rand.shuffle(all); if (left.length > 1 && left[0] === last) left.push(left.shift()); }
    return (last = left.shift());
  };
}

/** `[{ name, bars, heat, of, way }]` for a plot by its name, about `seconds` long, where a bar takes `bar` seconds. */
export function plotted(name, rand, seconds, bar) {
  let row = PLOTS[name].split(" ").flatMap((x) => { const [who, bars] = x.split(":"); return TOLD[who] ? rand.pick(TOLD[who]).split(" ") : [`${who}:${bars}`]; }).map((x) => { const [who, bars] = x.split(":"); return { name: who, bars: Number(bars) }; });
  const long = () => row.reduce((s, x) => s + x.bars, 0) * bar;
  // Too long for a small song: whole scenes go, from the second third on, and never the last hook or the end.
  while (long() > seconds * 1.12 && row.length > 5) {
    const spare = row.map((x, i) => i).filter((i) => i > 1 && i < row.length - 2 && row[i].name !== "lift" && !(row[i].name === "hook" && row.filter((x) => x.name === "hook").length < 3));
    if (!spare.length) break;
    const i = rand.pick(spare);
    row.splice(i, 1);
    // (Two lifts, or a lift into silence, would be left where one scene was.)
    row = row.filter((x, k) => !(x.name === "lift" && ["lift", "breath", "out", "half", undefined].includes(row[k + 1]?.name)));
  }
  // Too short for a slow one or a waltz: what is loud goes on.
  for (let k = 0; long() < seconds * 0.85 && k < 12; k++) { const i = rand.pick(row.map((x, i) => i).filter((i) => ["hook", "tear", "talk", "tune", "half", "breath"].includes(row[i].name) && row[i].bars < 16)); if (i === undefined) break; row[i].bars += row[i].bars >= 8 ? 8 : 4; }
  const ways = Object.fromEntries(Object.entries(WAYS).map(([who, all]) => [who, bag(rand.fork(who), all)]));
  return row.map((x) => ({ ...x, ...SCENES[x.name], way: ways[x.name]?.() ?? null }));
}
