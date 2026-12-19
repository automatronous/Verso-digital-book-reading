import { test, expect } from "@playwright/test";
import { books } from "./books";

test("paginated EPUB speed needs five timed forward turns and survives reload", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const now = performance.now.bind(performance);
    Object.defineProperty(performance, "now", {
      value: () =>
        now() + Number(document.documentElement?.dataset.elapsed ?? 0),
    });
  });
  await page.goto("/");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles((await books())[0]);
  await page.getByText("The Island Journal").first().click();
  await expect(page.locator("footer")).toContainText("Harbour");
  await page.waitForTimeout(500); // Allow font loading and initial repagination.
  const slider = page.getByLabel("Reading progress");
  const start = await slider.inputValue();
  const count = () =>
    page.evaluate(
      () =>
        new Promise<number>((resolve, reject) => {
          const req = indexedDB.open("verso");
          req.onsuccess = () => {
            const read = req.result
              .transaction("books")
              .objectStore("books")
              .openCursor();
            read.onsuccess = () => {
              resolve(read.result?.value.pace?.length ?? 0);
              req.result.close();
            };
            read.onerror = () => reject(read.error);
          };
          req.onerror = () => reject(req.error);
        }),
    );
  for (let i = 1; i <= 5; i++) {
    await page.evaluate((i) => {
      document.documentElement.dataset.elapsed = String(i * 60000);
    }, i);
    await page.getByLabel("Next", { exact: true }).click();
    await expect(slider).not.toHaveValue(start);
    await expect.poll(count).toBe(i);
    // Foliate ignores additional page turns for 100 ms after relocation.
    await page.waitForTimeout(200);
    await page.getByLabel("Previous", { exact: true }).click();
    await expect(slider).toHaveValue(start);
    await page.waitForTimeout(200);
  }
  await page.getByLabel("Library", { exact: true }).click();
  await page.reload();
  await page.getByRole("link", { name: "Statistics" }).click();
  await expect(
    page.getByText(/Estimated reading speed · \d+ words\/min/),
  ).toBeVisible();
});
