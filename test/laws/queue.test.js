// Who is worked on, and when.
import test from "node:test";
import assert from "node:assert/strict";
import { Unfit } from "../../remix/file.js";
import { Queue } from "../../studio/queue.js";

/** A queue with a worker that does what it is told when it is told. */
function desk(read = async (file) => ({ file })) {
  const sent = [], said = [], queue = new Queue({ post: (m) => sent.push(m), read, tell: (what, song, more) => said.push([what, song.name, more]) }), rest = () => new Promise((r) => setTimeout(r));
  const does = () => sent.at(-1)?.does, answer = (more) => queue.hear({ id: sent.at(-1).id, ...more });
  return { queue, sent, said, rest, does, answer, async finish() { await rest(); if (does() === "open") answer({ track: { bpm: 100 } }); answer({ remix: { take: sent.at(-1).take }, file: null }); await rest(); } };
}
/** (The page keeps the remix on the song; here there is no page.) */
const kept = (song, take) => { song.remix = { take }; };

test("songs are made one after another, in the order they came", async () => {
  const d = desk(), [a, b] = ["a.wav", "b.mp3"].map((name) => d.queue.add({ name }));
  await d.rest(); assert.equal(d.queue.job.song, a);
  await d.finish(); assert.equal(d.queue.job.song, b); assert.equal(d.does(), "open");
  await d.finish(); assert.equal(d.queue.job, null);
  assert.deepEqual(d.said.filter(([what]) => what === "made").map(([, name]) => name), ["a", "b"]);
});
test("another take comes before those who wait, but takes nobody's turn from him; and a song that was put away is opened again", async () => {
  const d = desk(), a = d.queue.add({ name: "a" }), b = d.queue.add({ name: "b" }), c = d.queue.add({ name: "c" });
  await d.finish(); kept(a, 1); d.queue.want(a, 2);
  assert.equal(d.queue.job.song, b);
  await d.finish(); assert.equal(d.queue.job.song, a); assert.equal(d.does(), "open");
  d.answer({ track: {} }); assert.deepEqual([d.does(), d.sent.at(-1).take], ["take", 2]);
  d.answer({ remix: { take: 2 } }); await d.rest(); assert.equal(d.queue.job.song, c);
});
test("a song that is still held is not read twice", async () => { const d = desk(), a = d.queue.add({ name: "a" }); await d.finish(); kept(a, 1); d.queue.want(a, 2); assert.equal(d.does(), "take"); });
test("who is called off is not heard of again, and the next begins", async () => {
  const d = desk(), a = d.queue.add({ name: "a" }), b = d.queue.add({ name: "b" });
  await d.rest(); const { id } = d.sent.at(-1);
  d.queue.remove(a); await d.rest();
  d.queue.hear({ id, track: {} }); assert.equal(a.track, null); assert.equal(d.queue.job.song, b); assert.deepEqual(d.queue.songs, [b]);
});
test("one that cannot be read says so, and the next begins", async () => {
  const d = desk(async (file) => { if (file.name === "a") throw new Unfit("no song"); return { file }; });
  d.queue.add({ name: "a" }); const b = d.queue.add({ name: "b" });
  await d.rest();
  assert.deepEqual(d.said.find(([what]) => what === "wrong"), ["wrong", "a", "no song"]); assert.equal(d.queue.songs[0].wrong, "no song"); assert.equal(d.queue.job.song, b);
});
test("who is asked for is next, and else who comes after the one that is heard", async () => {
  const d = desk(), [a, b, c, e] = ["a", "b", "c", "e"].map((name) => d.queue.add({ name }));
  d.queue.near = b; await d.finish(); kept(a, 1); assert.equal(d.queue.job.song, c);
  d.queue.hurry(b); await d.finish(); assert.equal(d.queue.job.song, b);
  await d.finish(); assert.equal(d.queue.job.song, e);
});
test("a take that goes wrong leaves the remix there was", async () => { const d = desk(), a = d.queue.add({ name: "a" }); await d.finish(); kept(a, 1); d.queue.want(a, 2); d.answer({ wrong: "oh" }); assert.deepEqual([d.queue.songs, a.wants, a.remix.take], [[a], 0, 1]); });
