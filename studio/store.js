// Where remixes are kept while the page is open: on the disk, in a place only this page has, for an album of
// them is a gigabyte. Where a browser has no such place they are kept in memory. Each page has a folder of its
// own and holds a lock by its name; a folder whose lock is free is of a page that is gone, and is thrown away.

const own = `remixes-${Date.now().toString(36)}-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36)}`;
const place = (async () => {
  try {
    if (!navigator.storage?.getDirectory || !navigator.locks) return null;
    const root = await navigator.storage.getDirectory();
    await new Promise((held) => { navigator.locks.request(own, () => { held(); return new Promise(() => {}); }); });
    (async () => { for await (const name of root.keys()) if (name.startsWith("remixes-") && name !== own) await navigator.locks.request(name, { ifAvailable: true }, (lock) => lock && root.removeEntry(name, { recursive: true })); })().catch(() => {});
    return await root.getDirectoryHandle(own, { create: true });
  } catch { return null; }
})();
let many = 0;
/** Keeps a file: gives it as a blob, and what throws it away. */
export async function keep(buffer, type) {
  const dir = await place;
  if (dir) {
    const name = `${++many}.wav`;
    try {
      const file = await dir.getFileHandle(name, { create: true }), to = await file.createWritable();
      await to.write(buffer); await to.close();
      return { blob: (await file.getFile()).slice(0, buffer.byteLength, type), free: () => { dir.removeEntry(name).catch(() => {}); } };
    } catch { dir.removeEntry(name).catch(() => {}); }
  }
  return { blob: new Blob([buffer], { type }), free() {} };
}
