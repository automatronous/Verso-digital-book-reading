import { test, expect, type Page } from "@playwright/test";
import { books } from "./books";
const input = (page: Page) => page.locator("input[type=file]").first();
test("fallback persists with concurrent tabs and a duplicate", async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    navigator.storage.getDirectory = async () => {
      throw new DOMException("Unavailable", "NotAllowedError");
    };
  });
  const second = await context.newPage();
  for (const p of [page, second]) {
    await p.goto("/");
    p.on("dialog", (d) => d.dismiss());
  }
  const [epub, pdf] = await books();
  await Promise.all([
    input(page).setInputFiles(epub),
    input(second).setInputFiles([epub, pdf]),
  ]);
  for (const p of [page, second])
    await expect(p.locator(".tile")).toHaveCount(2, { timeout: 15000 });
  await page.reload();
  await page.getByText("The Coast").first().click();
  await expect(page.locator(".textLayer").first()).toContainText("tide 1");
});
test("aborted import and restore preserve previous books", async ({
  page,
  context,
}) => {
  const [epub, pdf] = await books();
  await page.goto("/");
  await input(page).setInputFiles(epub);
  await page.getByText("The Island Journal").first().waitFor();
  await page.getByText("Settings & backup").click();
  const pending = page.waitForEvent("download");
  await page.getByText("Export backup").click();
  const path = await (await pending).path();
  await page.reload();
  await input(page).setInputFiles(pdf);
  await page.getByText("The Coast").first().waitFor();
  // Stop exactly at the metadata commit boundary, after file staging.
  const pause = async (p: Page, method: "add" | "clear") =>
    p.evaluate((method) => {
      const original = IDBObjectStore.prototype[method];
      Object.defineProperty(IDBObjectStore.prototype, method, {
        value: function (this: IDBObjectStore, ...args: unknown[]) {
          if (this.name === "books") {
            this.transaction.abort();
            document.documentElement.dataset.aborted = "true";
            throw new DOMException("Injected abort", "AbortError");
          }
          return Reflect.apply(original, this, args);
        },
      });
    }, method);
  await pause(page, "clear");
  await page.getByText("Settings & backup").click();
  await page.getByLabel("Restore mode").selectOption("Replace");
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Restore archive").setInputFiles(path);
  await expect(page.locator("html")).toHaveAttribute("data-aborted", "true");
  await page.reload();
  await expect(page.locator(".tile")).toHaveCount(2);
  const other = await context.newPage();
  await other.goto("/");
  await pause(other, "add");
  await input(other).setInputFiles((await books(12))[1]);
  await expect(other.locator("html")).toHaveAttribute("data-aborted", "true");
  await other.close();
  await page.reload();
  await expect(page.locator(".tile")).toHaveCount(2);
  await page.getByText("The Island Journal").first().click();
  await expect(page.locator("footer")).toContainText("Harbour");
});
