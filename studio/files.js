// What somebody drops may be songs, or folders with folders in them. This finds the songs, reads what
// is written on them (ID3) and puts them in the order of the record.

const SONG = /\.(mp3|wav|wave)$/i, names = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
/** Of a folder only what looks like a song is taken; what was picked by hand is taken as it is, and is told if it is none. */
const taken = ({ path, picked }) => picked || (SONG.test(path) && !path.split("/").pop().startsWith("."));

/** The songs of a drop, as `{ file, path }`. (What was dropped has to be asked for at once: a moment later the browser has forgotten.) */
export function dropped(transfer) {
  const entries = [...(transfer.items ?? [])].map((item) => item.webkitGetAsEntry?.()).filter(Boolean);
  if (!entries.some((e) => e.isDirectory)) return Promise.resolve(chosen(transfer.files));
  const fileOf = (entry) => new Promise((done, no) => entry.file(done, no));
  const walk = async (entry, picked) => {
    if (entry.isFile) return [{ file: await fileOf(entry), path: entry.fullPath.slice(1), picked }];
    const reader = entry.createReader(), all = [];
    // (It gives a hundred at a time, and then none.)
    for (;;) { const some = await new Promise((done, no) => reader.readEntries(done, no)); if (!some.length) break; all.push(...some); }
    return (await Promise.all(all.map((e) => walk(e, false)))).flat();
  };
  return Promise.all(entries.map((e) => walk(e, true))).then((all) => all.flat().filter(taken));
}
/** The songs of a file chooser. */
export const chosen = (files) => [...files].map((file) => ({ file, path: file.webkitRelativePath || file.name, picked: !file.webkitRelativePath })).filter(taken);

const folder = (path) => path.split("/").slice(0, -1).join("/");
/** In the order of the record: by folder, by disc and number as they are written on the songs, and else by name, where 2 comes before 10. */
export const ordered = (songs) => [...songs].sort((a, b) => names.compare(folder(a.path), folder(b.path)) || (a.tags.disc ?? 1) - (b.tags.disc ?? 1) || (a.tags.track ?? 1e6) - (b.tags.track ?? 1e6) || names.compare(a.path, b.path));
/** What a lot of songs is called: the name of the record if they all have the same, or of the folder they were in. */
export function titleOf(songs) {
  const album = songs[0]?.tags.album, top = songs[0]?.path.split("/");
  if (album && songs.every((s) => s.tags.album === album)) return album;
  return top?.length > 1 && songs.every((s) => s.path.split("/")[0] === top[0]) ? top[0] : null;
}

// ---- What is written on an MP3 ----

const loose = (b, at) => ((b[at] & 127) << 21) | ((b[at + 1] & 127) << 14) | ((b[at + 2] & 127) << 7) | (b[at + 3] & 127), whole = (b, at) => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;
const letters = (b) => String.fromCharCode(...b);
function text(b) {
  const [kind] = b, own = b.subarray(1), swapped = kind === 2 || (own[0] === 0xfe && own[1] === 0xff);
  return new TextDecoder(kind === 3 ? "utf-8" : kind === 0 ? "windows-1252" : swapped ? "utf-16be" : "utf-16le").decode(own).replace(/^\ufeff/, "").split("\0")[0].trim();
}
/** A picture: past its kind, what it is of, and a word about it. */
function picture(b, old) {
  let at = 1;
  if (old) at += 3; else while (at < b.length && b[at]) at++;
  at += old ? 1 : 2;
  if (b[0] === 1 || b[0] === 2) { while (at + 1 < b.length && (b[at] || b[at + 1])) at += 2; at += 2; } else { while (at < b.length && b[at]) at++; at++; }
  return at < b.length ? new Blob([b.slice(at)]) : null;
}
const NAMES = { TIT2: "title", TT2: "title", TPE1: "artist", TP1: "artist", TALB: "album", TAL: "album", TRCK: "track", TRK: "track", TPOS: "disc", TPA: "disc" };
/** `{ title, artist, album, track, disc, art }`, as much of it as there is. A tag that is damaged is no reason not to play a song. */
export async function tagsOf(file) {
  try {
    const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
    if (head.length < 10 || letters(head.subarray(0, 3)) !== "ID3") return {};
    const version = head[3], old = version === 2, wide = old ? 6 : 10, out = {};
    let b = new Uint8Array(await file.slice(10, 10 + Math.min(loose(head, 6), 12 << 20)).arrayBuffer()), at = 0;
    // (Older ones may have a nothing after each 255, so that no player takes it for sound.)
    if (head[5] & 128 && version < 4) { let to = 0; const c = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) { c[to++] = b[i]; if (b[i] === 255 && b[i + 1] === 0) i++; } b = c.subarray(0, to); }
    if (head[5] & 64 && !old) at = version === 4 ? loose(b, 0) : whole(b, 0) + 4;
    while (at + wide < b.length) {
      const id = letters(b.subarray(at, at + (old ? 3 : 4)));
      if (!/^[A-Z][A-Z0-9]+$/.test(id)) break;
      const size = old ? (b[at + 3] << 16) | (b[at + 4] << 8) | b[at + 5] : version === 4 ? loose(b, at + 4) : whole(b, at + 4), own = b.subarray(at + wide, at + wide + size), name = NAMES[id];
      if (name && own.length > 1) { const said = text(own), n = parseInt(said, 10); if (name !== "track" && name !== "disc") { if (said) out[name] = said; } else if (n > 0) out[name] = n; }
      if ((id === "APIC" || id === "PIC") && own.length > 8 && !out.art) out.art = picture(own, old);
      at += wide + size;
    }
    return out;
  } catch { return {}; }
}
