import { test, expect } from "@playwright/test";
import { existsSync } from "node:fs";
for (const file of [
  "calculus.pdf",
  "alice.epub",
  "pride.epub",
  "whale.epub",
  "war.epub",
  "cole-voyage-of-life.epub",
  "wasteland-woff.epub",
  "fixed.epub",
  "short.pdf",
  "columns.pdf",
  "scan.pdf",
]) {
  const path = ".cache/books/" + file;
  if (existsSync(path))
    test("public corpus " + file, async ({ page }, info) => {
      const start = Date.now();
      await page.goto("/");
      await page.getByText("Your library awaits").waitFor();
      const loaded = Date.now();
      await page.locator("input[type=file]").first().setInputFiles(path);
      await expect(page.locator(".tile,[role=alert]").first()).toBeVisible({
        timeout: 30000,
      });
      const error = await page.locator("[role=alert]").allTextContents();
      expect(error).toEqual([]);
      const imported = Date.now();
      await page.locator(".tile a").click();
      const pdf = file.endsWith("pdf");
      await expect(page.locator("footer span").first()).not.toBeEmpty({
        timeout: 15000,
      });
      if (pdf)
        await expect(page.locator(".sheet canvas").first()).toBeVisible();
      else
        await expect
          .poll(() => page.frames().some((f) => f.url().startsWith("blob:")))
          .toBeTruthy();
      console.log(
        "timing",
        file,
        loaded - start,
        imported - loaded,
        Date.now() - imported,
      );
      await page.waitForTimeout(500);
      await page.screenshot({ path: info.outputPath("open.png") });
      const before = await page.locator("footer").innerText();
      await page.getByLabel("Contents", { exact: true }).click();
      if ((await page.getByLabel("Location").getAttribute("max")) === "1") {
        await page
          .getByRole("dialog")
          .getByRole("button", { name: /GAME OF CHESS/i })
          .click();
      } else {
        await page
          .getByLabel("Location")
          .fill(
            file === "scan.pdf"
              ? "402"
              : file === "columns.pdf"
                ? "9"
                : file === "war.epub"
                  ? "6"
                  : "2",
          );
        await page.getByText("Go", { exact: true }).click();
      }
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect
        .poll(() => page.locator("footer").innerText())
        .not.toBe(before);
      await page.waitForTimeout(500);
      await page.screenshot({ path: info.outputPath("inside.png") });
      expect(await page.locator("[role=alert]").allTextContents()).toEqual([]);
    });
}
