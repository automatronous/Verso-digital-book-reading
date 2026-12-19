import Dexie, { type Table } from "dexie";
import { type z } from "zod";
import {
  type Book,
  type Mark,
  type session,
  type collection,
  type prefs,
  defaults,
} from "./model";
export class Library extends Dexie {
  books!: Table<Book, string>;
  files!: Table<{ hash: string; data?: Blob | ArrayBuffer }, string>;
  covers!: Table<
    { id: string; data: Blob | ArrayBuffer; type?: string },
    string
  >;
  marks!: Table<Mark, string>;
  collections!: Table<z.infer<typeof collection>, string>;
  sessions!: Table<z.infer<typeof session>, string>;
  prefs!: Table<z.infer<typeof prefs>, string>;
  constructor(name = "verso") {
    super(name);
    this.version(1).stores({
      books: "id,hash,last",
      files: "hash",
      covers: "id",
      marks: "id,book",
      collections: "id",
      prefs: "id",
    });
    this.version(2).stores({
      sessions: "id,book,start",
      books: "id,hash,last,*collections",
    });
  }
}
export const db = new Library();
export const initial = {
  id: "global",
  settings: defaults,
  goal: 20,
  list: false,
} as const;
export async function preference(p: Partial<z.infer<typeof prefs>>) {
  await db.transaction("rw", db.prefs, async () => {
    await db.prefs.put({ ...initial, ...(await db.prefs.get("global")), ...p });
  });
}
export function exclusive<T>(work: () => Promise<T>) {
  return navigator.locks
    ? navigator.locks.request("verso-files", work)
    : work();
}
async function directory() {
  return (await navigator.storage.getDirectory()).getDirectoryHandle("verso", {
    create: true,
  });
}
export async function original(hash: string) {
  const row = await db.files.get(hash);
  if (!row) throw Error("Missing file. Restore from a backup.");
  if (row.data)
    return row.data instanceof Blob ? row.data : new Blob([row.data]);
  return (await (await directory()).getFileHandle(hash)).getFile();
}
export async function stage(hash: string, data: Blob) {
  if (await db.files.get(hash)) return;
  const { quota, usage } = (await navigator.storage?.estimate?.()) ?? {};
  if (quota && usage != null && quota - usage < data.size)
    throw Error("Insufficient local storage. Free space and retry.");
  try {
    const h = await (await directory()).getFileHandle(hash, { create: true });
    const w = await h.createWritable();
    await data.stream().pipeTo(w);
    if ((await h.getFile()).size !== data.size) throw Error("Incomplete write");
  } catch (e) {
    if (e instanceof DOMException && e.name === "QuotaExceededError") throw e;
    // Some ephemeral WebKit stores reject structured-cloned Blobs.
    try {
      await db.files.add({ hash, data });
    } catch (err) {
      if (!(err instanceof Error) || err.name !== "UnknownError") throw err;
      await db.files.add({ hash, data: await data.arrayBuffer() });
    }
    return;
  }
  await db.files.add({ hash });
}
// Only collect while holding the same lock as writers. A crash leaves at most unreferenced bytes.
export async function collect() {
  const live = new Set((await db.books.toArray()).map((b) => b.hash));
  const hashes = await db.files.toCollection().primaryKeys();
  await db.files.bulkDelete(hashes.filter((h) => !live.has(h)));
  const dir = await directory().catch(() => null);
  if (dir)
    for await (const key of (
      dir as FileSystemDirectoryHandle & { keys(): AsyncIterable<string> }
    ).keys()) {
      if (
        /^[a-f0-9]{64}$/.test(key) &&
        (!live.has(key) || (await db.files.get(key))?.data)
      )
        await dir.removeEntry(key);
    }
}
export function removeBook(id: string) {
  return exclusive(async () => {
    await db.transaction("rw", db.tables, async () => {
      await db.books.delete(id);
      await db.covers.delete(id);
      await db.marks.where({ book: id }).delete();
      await db.sessions.where({ book: id }).delete();
    });
    await collect();
  });
}

export async function coverRecord(id: string, blob: Blob) {
  return { id, type: blob.type, data: await blob.arrayBuffer() };
}
export async function getCover(id: string) {
  const row = await db.covers.get(id);
  if (row)
    return row.data instanceof Blob
      ? row.data
      : new Blob([row.data], { type: row.type });
}
