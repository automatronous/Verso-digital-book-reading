import "fake-indexeddb/auto";
import { test, expect } from "vitest";
import { db, preference, stage, original, collect } from "./db";
test("fallback files, orphan recovery and preference persistence", async () => {
  await stage("x", new Blob(["original"]));
  expect(await (await original("x")).text()).toBe("original");
  await collect();
  expect(await db.files.count()).toBe(0);
  await preference({ goal: 30 });
  db.close();
  await db.open();
  expect((await db.prefs.get("global"))?.goal).toBe(30);
});
test("throwing during upgrade rolls back all changes", async () => {
  const { default: Dexie } = await import("dexie");
  const old = new Dexie("rollback");
  old.version(1).stores({ books: "id" });
  await old.table("books").add({ id: "old" });
  old.close();
  const next = new Dexie("rollback");
  next.version(1).stores({ books: "id" });
  next
    .version(2)
    .stores({ books: "id,last" })
    .upgrade(async (tx) => {
      await tx.table("books").clear();
      throw Error("forced rollback");
    });
  await expect(next.open()).rejects.toThrow();
  next.close();
  await old.open();
  expect(await old.table("books").get("old")).toEqual({ id: "old" });
  await old.delete();
});
