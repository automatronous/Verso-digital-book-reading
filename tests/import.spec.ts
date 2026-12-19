import { test, expect } from "@playwright/test";
import { books } from "./books";
test("PDF worker loads source imports and persists the correct SHA-256", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const Base = window.Worker;
    window.Worker = class extends Base {
      constructor(url: string | URL, opts?: WorkerOptions) {
        super(url, opts);
        if (String(url).includes("hash.worker"))
          document.documentElement.dataset.hashWorker = opts?.type ?? "classic";
      }
    };
  });
  await page.goto("/");
  const pdf = (await books())[1];
  await page.locator("input[type=file]").first().setInputFiles(pdf);
  await expect(page.locator("html")).toHaveAttribute(
    "data-hash-worker",
    "module",
  );
  await expect(page.locator(".tile")).toContainText("The Coast");
  const hash = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const req = indexedDB.open("verso");
        req.onsuccess = () => {
          const cursor = req.result
            .transaction("books")
            .objectStore("books")
            .openCursor();
          cursor.onsuccess = () => {
            resolve(cursor.result?.value.hash);
            req.result.close();
          };
        };
        req.onerror = () => reject(req.error);
      }),
  );
  const { createHash } = await import("node:crypto");
  expect(hash).toBe(createHash("sha256").update(pdf.buffer).digest("hex"));
});
