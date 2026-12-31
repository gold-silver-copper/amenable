// What a remix is, in words and as a picture, for whoever looks while he listens.

const REST = { whole: "voice left whole", cut: "voice cut up", call: "voice said, then cut", said: "one syllable, over and over", gone: "no voice" };
const LOW = { 808: "808", torn: "torn 808", reese: "reese", rust: "rusty reese", own: "its own bass, driven" };
const beatOf = ([word, ...x]) => { const inner = x.find((y) => Array.isArray(y)); return inner ? beatOf(inner) : word === "own" ? "own beat" : word; };
/** A short name: its first break and its first bass. */
export const called = (tree) => `${tree[3][1]} ${beatOf(tree[3][2])}, ${LOW[tree[8][1]].split(",")[0]}`;
/** Two or three things one can hear in it. */
export const told = (tree, score) => [REST[tree[12][0]], `${tree[3][1]} and ${tree[4][1]} drums`, score.semis ? `${Math.abs(score.semis)} semitones ${score.semis > 0 ? "up" : "down"}` : "at its own pitch", tree[16] === "copy" ? "tape of a tape" : tree[16] === "worn" ? "worn tape" : ""].filter(Boolean);
/** Who is cut where in a part of it: rows of `[from, to, how]`, 0 to 1, for drums, voice, band and bass. */
export function picture(score, [from, to]) {
  const at = (x) => (x - from) / (to - from), rows = { drums: [], voice: [], band: [], bass: [] }, name = { one: "drums", two: "drums", own: "drums", voice: "voice", band: "band" };
  for (const c of score.cuts) if (c.at + c.len > from && c.at < to && !c.thin) rows[name[c.who]].push([Math.max(0, at(c.at)), Math.min(1, at(c.at + c.len)), c.done ?? ""]);
  for (const b of score.basses) if (b.at >= from && b.at < to) rows.bass.push([at(b.at), Math.min(1, at(b.at + b.len)), ""]);
  return { rows, drop: at(score.drop), beats: (to - from) / 4 };
}
