import { getCover, coverRecord } from "../db";
import { BlobReader, BlobWriter, TextReader, ZipWriter } from "@zip.js/zip.js";
import { db, original, stage, collect, exclusive } from "../db";
import { manifest } from "../model";
import { digest } from "./hash";
import { archive } from "./archive";
import { format } from "./import";
type Progress = (s: string) => void;
export function backup(progress: Progress) {
  return exclusive(async () => {
    const zip = new ZipWriter(new BlobWriter());
    const snapshot = await db.transaction("r", db.tables, async () => ({
      version: 1,
      books: await db.books.toArray(),
      marks: await db.marks.toArray(),
      sessions: await db.sessions.toArray(),
      collections: await db.collections.toArray(),
      prefs: await db.prefs.toArray(),
      covers: {} as Record<string, string>,
    }));
    const written = new Set<string>();
    for (const b of snapshot.books) {
      progress("Packing " + b.title);
      if (!written.has(b.hash)) {
        const data = await original(b.hash);
        if ((await digest(data)) !== b.hash)
          throw Error("Original file integrity check failed");
        await zip.add("books/" + b.hash, new BlobReader(data), { level: 0 });
        written.add(b.hash);
      }
      const cover = await getCover(b.id);
      if (cover) {
        snapshot.covers[b.id] = await digest(cover);
        await zip.add("covers/" + b.id, new BlobReader(cover), {
          level: 0,
        });
      }
    }
    const json = JSON.stringify(validate(snapshot));
    if (
      new Blob([json]).size > 64 * 1024 ** 2 ||
      written.size + Object.keys(snapshot.covers).length + 2 > 10000
    )
      throw Error("Library exceeds backup limits");
    await zip.add("manifest.json", new TextReader(json), { level: 0 });
    await zip.add("checksum", new TextReader(await digest(new Blob([json]))));
    const result = await zip.close();
    if (result.size > 8 * 1024 ** 3)
      throw Error("Archive exceeds restore limits");
    return result;
  });
}
export function validate(data: unknown) {
  const m = manifest.parse(data);
  const ids = new Set(m.books.map((b) => b.id)),
    groups = new Set(m.collections.map((g) => g.id));
  if (
    m.prefs.length > 1 ||
    [m.marks, m.sessions, m.collections].some(
      (list) => new Set(list.map((r) => r.id)).size !== list.length,
    ) ||
    ids.size !== m.books.length ||
    m.books.some((b) => b.collections.some((id) => !groups.has(id))) ||
    [...m.sessions, ...m.marks].some((x) => !ids.has(x.book))
  )
    throw Error("Invalid backup references");
  return m;
}
export function restore(file: File, replace: boolean, progress: Progress) {
  return exclusive(async () => {
    const zip = await archive(file, true);
    async function verified(name: string, hash?: string) {
      const data = await zip.read(name);
      if (!data || !hash || (await digest(data)) !== hash)
        throw Error("Backup integrity failed for " + name);
      return data;
    }
    try {
      if (
        (zip.entries.get("manifest.json")?.uncompressedSize ?? Infinity) >
        64 * 1024 ** 2
      )
        throw Error("Missing or oversized manifest");
      if (zip.entries.get("checksum")?.uncompressedSize !== 64)
        throw Error("Missing or invalid checksum");
      const data = await verified(
        "manifest.json",
        await (await zip.read("checksum"))?.text(),
      );
      const m = validate(JSON.parse(await data.text()));
      const current = await db.books.toArray();
      const existing = new Set(replace ? [] : current.map((b) => b.hash));
      const additions = m.books.filter((b) => !existing.has(b.hash));
      const checked = new Set<string>(),
        covers: Awaited<ReturnType<typeof coverRecord>>[] = [];
      for (const b of m.books) {
        progress("Checking " + b.title);
        if (!checked.has(b.hash)) {
          const blob = await verified("books/" + b.hash, b.hash);
          if (
            blob.size !== b.size ||
            format(b.name, await blob.slice(0, 8).text()) !== b.format
          )
            throw Error("Invalid restored book");
          if (await db.files.get(b.hash)) {
            const previous = await original(b.hash).catch(() => null);
            if (!previous || (await digest(previous)) !== b.hash)
              throw Error(
                "Existing file is damaged. Restore into a fresh browser profile.",
              );
          } else await stage(b.hash, blob);
          checked.add(b.hash);
        }
        if (m.covers[b.id]) {
          const data = await verified("covers/" + b.id, m.covers[b.id]);
          if (additions.includes(b)) covers.push(await coverRecord(b.id, data));
        }
      }
      const ids = new Set(additions.map((b) => b.id));
      await db.transaction("rw", db.tables, async () => {
        if (replace) {
          for (const table of db.tables)
            if (table.name !== "files") await table.clear();
        }
        await db.books.bulkAdd(additions);
        await db.covers.bulkAdd(covers);
        for (const g of m.collections)
          if (!(await db.collections.get(g.id))) await db.collections.add(g);
        await db.sessions.bulkAdd(m.sessions.filter((e) => ids.has(e.book)));
        await db.marks.bulkAdd(m.marks.filter((e) => ids.has(e.book)));
        if (replace || !(await db.prefs.count()))
          await db.prefs.bulkPut(m.prefs);
      });
      return (
        additions.length +
        " restored · " +
        (m.books.length - additions.length) +
        " duplicates skipped"
      );
    } finally {
      await zip.close();
      await collect();
    }
  });
}
