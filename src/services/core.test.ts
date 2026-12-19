import "fake-indexeddb/auto";
import { test, expect, vi } from "vitest";
import { format } from "./import";
import { safePath, archive } from "./archive";
import { validate } from "./backup";
import { activeSeconds } from "./activity";
import { matchesAnchor, rotateRect } from "../engines/anchors";
import { stage, Library } from "../db";
import Dexie from "dexie";
import { BlobWriter, ZipWriter, TextReader } from "@zip.js/zip.js";
test("extensions and signatures must agree", () => {
  expect(format("a.pdf", "%PDF-1")).toBe("PDF");
  expect(format("a.EPUB", "PK\x03\x04")).toBe("EPUB");
  for (const name of ["a.js", "a.epub"])
    expect(() => format(name, "%PDF-1")).toThrow();
});
test("rejects traversal, drive paths and malformed archives", async () => {
  for (const name of ["../b", "a/../../b", "C:/test", "/test", "a\\b"])
    expect(safePath(name)).toBe(false);
  await expect(archive(new Blob(["invalid"]))).rejects.toThrow();
  const writer = new ZipWriter(new BlobWriter());
  await writer.add("test", new TextReader("x".repeat(2 ** 21)));
  await expect(archive(await writer.close())).rejects.toThrow(/limits/);
});
test("restore refuses incompatible versions and orphan history", () => {
  const m = {
    version: 1,
    books: [],
    marks: [],
    sessions: [],
    prefs: [],
    collections: [],
    covers: {},
  };
  expect(validate(m)).toEqual(m);
  expect(() => validate({ ...m, version: 3 })).toThrow();
  expect(() =>
    validate({
      ...m,
      sessions: [
        {
          id: crypto.randomUUID(),
          book: crypto.randomUUID(),
          start: 1,
          seconds: 3,
        },
      ],
    }),
  ).toThrow(/references/);
});
test("activity excludes hidden, idle and suspended time", () => {
  expect(activeSeconds(0, 10000, 0, true)).toBe(0);
  expect(activeSeconds(0, 30000, 0, false)).toBe(15);
  expect(activeSeconds(119000, 128000, 0, false)).toBe(1);
  expect(activeSeconds(121000, 128000, 0, false)).toBe(0);
});
test("PDF rectangle rotation and text reference guard", () => {
  expect(rotateRect([10, 20, 30, 5, 0], 90)).toEqual([75, 10, 5, 30]);
  expect(rotateRect([75, 10, 5, 30, 90], 0)).toEqual([10, 20, 30, 5]);
  expect(matchesAnchor("a sentence", "a\nsentence")).toBe(true);
  expect(matchesAnchor("changed", "another")).toBe(false);
});
test("quota failure occurs before writing", async () => {
  vi.stubGlobal("navigator", {
    storage: { estimate: async () => ({ quota: 5, usage: 4 }) },
  });
  try {
    await expect(stage("abc", new Blob(["large"]))).rejects.toThrow(
      /Insufficient/,
    );
  } finally {
    vi.unstubAllGlobals();
  }
});
test("version 1 records survive opening version 2", async () => {
  const old = new Dexie("migration");
  old.version(1).stores({
    books: "id,hash,last",
    files: "hash",
    covers: "id",
    marks: "id,book",
    collections: "id",
    prefs: "id",
  });
  await old
    .table("books")
    .put({ id: "example", pos: { index: 12 }, collections: ["shelf"] });
  old.close();
  const next = new Library("migration");
  expect(
    (await next.books.where("collections").equals("shelf").first())?.pos?.index,
  ).toBe(12);
  expect(await next.sessions.count()).toBe(0);
  await next.delete();
});
import { pageSample, estimate } from "./pace";
test("reading pace rejects glances and idle pages, requires five samples and resists outliers", () => {
  expect(pageSample(200, 60000)).toBe(200);
  expect(pageSample(50, 8000)).toBe(null);
  expect(pageSample(300, 150000)).toBe(null);
  expect(estimate([180, 215])).toBe(null);
  expect(estimate([190, 180, 610, 200, 195])).toBe(195);
});
