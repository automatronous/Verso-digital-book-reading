import {
  ZipReader,
  BlobReader,
  BlobWriter,
  type FileEntry,
  configure,
} from "@zip.js/zip.js";
configure({ useWebWorkers: false });
export function safePath(name: string) {
  return !/(^\/|\\|:|\0|(^|\/)\.\.(\/|$))/.test(name);
}
export async function archive(file: Blob, backup = false) {
  const zip = new ZipReader(new BlobReader(file));
  const entries = new Map<string, FileEntry>();
  let size = 0,
    count = 0;
  for await (const e of zip.getEntriesGenerator()) {
    if (
      ++count > 10000 ||
      !safePath(e.filename) ||
      entries.has(e.filename) ||
      e.encrypted
    )
      throw Error("Unsafe, encrypted or oversized archive");
    if (e.directory) continue;
    size += e.uncompressedSize;
    if (
      size > (backup ? 8 * 1024 : 512) * 1024 ** 2 ||
      e.uncompressedSize > (backup ? 512 : 64) * 1024 ** 2 ||
      e.uncompressedSize > Math.max(1024 ** 2, 250 * e.compressedSize)
    )
      throw Error("Archive exceeds safe extraction limits");
    entries.set(e.filename, e);
  }
  async function read(name: string) {
    const entry = entries.get(name);
    if (!entry) return null;
    const blob = await entry.getData(new BlobWriter(), {
      checkSignature: true,
      onprogress(n) {
        if (n > entry.uncompressedSize) throw Error("Invalid entry size");
      },
    });
    if (blob.size !== entry.uncompressedSize) throw Error("Incomplete entry");
    return blob;
  }
  return { entries, read, close: () => zip.close() };
}
