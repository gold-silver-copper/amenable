// Many files as one, as they are: a WAV hardly gets smaller. The files themselves are not read
// for it; the archive is made of them where they lie, so an album of any size takes no memory.

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
/** The check sum such an archive has of each file. */
export function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

/** The most bytes an archive of this kind can have. */
export const MOST = 0xffffffff;
/** `files` are `{ name, blob, crc }`. */
export function zipOf(files, when = new Date()) {
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1), date = (Math.max(0, when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  const parts = [], index = [];
  let at = 0;
  for (const { name, blob, crc } of files) {
    const word = new TextEncoder().encode(name), own = (sign, more) => {
      const v = new DataView(new ArrayBuffer(more ? 46 : 30)), o = more ? 2 : 0;
      v.setUint32(0, sign, true); if (more) v.setUint16(4, 20, true);
      // (Its name is in UTF-8, and it is stored as it is.)
      v.setUint16(4 + o, 20, true); v.setUint16(6 + o, 0x0800, true); v.setUint16(10 + o, time, true); v.setUint16(12 + o, date, true);
      v.setUint32(14 + o, crc, true); v.setUint32(18 + o, blob.size, true); v.setUint32(22 + o, blob.size, true); v.setUint16(26 + o, word.length, true);
      if (more) v.setUint32(42, at, true);
      return v;
    };
    parts.push(own(0x04034b50, false), word, blob); index.push(own(0x02014b50, true), word);
    at += 30 + word.length + blob.size;
  }
  const size = index.reduce((n, p) => n + p.byteLength, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...index, end], { type: "application/zip" });
}
/** A name any computer can have on its disk. */
export const plain = (name) => name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").replace(/[. ]+$/, "").slice(0, 120) || "song";
