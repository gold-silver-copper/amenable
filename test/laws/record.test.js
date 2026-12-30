// A folder of songs, what is written on them, and all of them as one file.
import test from "node:test";
import assert from "node:assert/strict";
import { chosen, dropped, ordered, tagsOf, titleOf } from "../../studio/files.js";
import { crc32, plain, zipOf } from "../../studio/zip.js";

const song = (path, tags = {}) => ({ path, tags });
test("songs are in the order of the record", () => {
  assert.deepEqual(ordered(["a/10 x.mp3", "a/2 y.mp3", "a/1 z.mp3"].map((p) => song(p))).map((s) => s.path), ["a/1 z.mp3", "a/2 y.mp3", "a/10 x.mp3"]);
  assert.deepEqual(ordered([song("r/a", { track: 1, disc: 2 }), song("r/b", { track: 2 }), song("r/c", { track: 1 }), song("r/d")]).map((s) => s.path), ["r/c", "r/b", "r/d", "r/a"]);
});
test("a record has the name that is on its songs, or its folder's", () => {
  assert.equal(titleOf([song("x/a", { album: "Loveless" }), song("y/b", { album: "Loveless" })]), "Loveless");
  assert.equal(titleOf([song("x/a", { album: "Loveless" }), song("x/b")]), "x");
  assert.equal(titleOf([song("a"), song("b")]), null);
});
test("of a folder only songs are taken; what is picked by hand is", async () => {
  const of = (name, webkitRelativePath = "") => ({ name, webkitRelativePath });
  assert.deepEqual(chosen([of("a.mp3", "r/a.mp3"), of("b.jpg", "r/b.jpg"), of(".c.mp3", "r/.c.mp3"), of("d.txt")]).map((s) => s.path), ["r/a.mp3", "d.txt"]);
  const file = (path) => ({ isFile: true, fullPath: path, file: (done) => done({ path }) }), dir = (path, inside) => { let left = [inside.slice(0, 1), inside.slice(1), []]; return { isDirectory: true, fullPath: path, createReader: () => ({ readEntries: (done) => done(left.shift()) }) }; };
  const tree = dir("/r", [file("/r/1.mp3"), dir("/r/two", [file("/r/two/2.WAV"), file("/r/two/x.png")])]);
  assert.deepEqual((await dropped({ items: [{ webkitGetAsEntry: () => tree }], files: [] })).map((s) => s.path), ["r/1.mp3", "r/two/2.WAV"]);
});

const size = (n) => [n >>> 21, (n >>> 14) & 127, (n >>> 7) & 127, n & 127], bytes = (s) => [...new TextEncoder().encode(s)];
function tagged(version, frames) {
  const all = frames.flatMap(([id, own]) => (version === 2 ? [...bytes(id), own.length >> 16, (own.length >> 8) & 255, own.length & 255, ...own] : [...bytes(id), ...(version === 4 ? size(own.length) : [0, own.length >> 16, (own.length >> 8) & 255, own.length & 255]), 0, 0, ...own]));
  return new Blob([Uint8Array.from([...bytes("ID3"), version, 0, 0, ...size(all.length + 20), ...all, ...Array(20).fill(0)])]);
}
test("what is written on a song is read, in all the ways it is written", async () => {
  const wide = [1, 0xff, 0xfe, ...[..."Ünder"].flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8]), 0, 0];
  const got = await tagsOf(tagged(3, [["TIT2", wide], ["TRCK", [0, ...bytes("7/12")]], ["TALB", [0, 0xc9, 0x74]], ["APIC", [0, ...bytes("image/png"), 0, 3, ...bytes("x"), 0, 9, 8, 7]]]));
  assert.deepEqual([got.title, got.track, got.album], ["Ünder", 7, "Ét"]); assert.deepEqual([...new Uint8Array(await got.art.arrayBuffer())], [9, 8, 7]);
  assert.deepEqual(await tagsOf(tagged(4, [["TIT2", [3, ...bytes("Łódź")]], ["TPOS", [3, ...bytes("2")]]])), { title: "Łódź", disc: 2 });
  assert.deepEqual(await tagsOf(tagged(2, [["TT2", [0, ...bytes("Old")]], ["TP1", [0, ...bytes("Her")]]])), { title: "Old", artist: "Her" });
  for (const bad of [new Blob([]), new Blob(["RIFF"]), new Blob([Uint8Array.from([...bytes("ID3"), 3, 0, 64, 0, 0, 0, 9, 255, 255, 255, 255])])]) assert.deepEqual(await tagsOf(bad), {});
});
test("an archive has every file where it says", async () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
  const files = ["one", "zwölf"].map((name) => ({ name: `${name}.wav`, blob: new Blob([name]), crc: crc32(new TextEncoder().encode(name)) })), b = new Uint8Array(await zipOf(files).arrayBuffer()), v = new DataView(b.buffer), end = b.length - 22;
  assert.equal(v.getUint32(end, true), 0x06054b50); assert.equal(v.getUint16(end + 10, true), 2); assert.equal(v.getUint32(end + 12, true) + v.getUint32(end + 16, true), end);
  let at = v.getUint32(end + 16, true);
  for (const { name, blob, crc } of files) {
    const long = v.getUint16(at + 28, true), from = v.getUint32(at + 42, true);
    assert.equal(v.getUint32(at, true), 0x02014b50); assert.equal(v.getUint32(at + 16, true), crc); assert.equal(new TextDecoder().decode(b.subarray(at + 46, at + 46 + long)), name);
    assert.equal(v.getUint32(from, true), 0x04034b50); assert.equal(new TextDecoder().decode(b.subarray(from + 30 + long, from + 30 + long + blob.size)), await blob.text());
    at += 46 + long;
  }
});
test("a name fits any disk", () => { assert.equal(plain('AC/DC: "What?"'), "AC_DC_ _What__"); assert.equal(plain("..."), "song"); });
