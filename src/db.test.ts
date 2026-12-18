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
