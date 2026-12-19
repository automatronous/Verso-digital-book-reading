import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { books } from "./books";
async function download(page: Page, name: string) {
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name, exact: true }).click();
  return readFileSync(await (await file).path());
}
test("filter, favourites, original download, cover replacement and collection changes", async ({
  page,
}) => {
  await page.goto("/");
  const files = await books();
  await page.locator("input[type=file]").first().setInputFiles(files);
  await expect(page.locator(".tile")).toHaveCount(2);
  await page.getByLabel("Sort books").selectOption("Author");
  await expect(page.locator(".tile").first()).toContainText("L. Shore");
  await page.getByLabel("Search library").fill("River");
  await expect(page.locator(".tile")).toHaveCount(1);
  await page.getByLabel("Clear").click();
  await expect(page.locator(".tile")).toHaveCount(2);
  await page.getByLabel("Filter books", { exact: true }).click();
  await page.getByLabel("Format").selectOption("EPUB");
  await page.getByText("Show books").click();
  await expect(page.locator(".tile")).toHaveCount(1);
  await page.getByLabel("Favourite", { exact: true }).click();
  await page.getByRole("link", { name: "Favourites" }).click();
  await expect(page.locator(".tile")).toContainText("Island");
  await page.getByLabel("Book details").click();
  expect((await download(page, "Original")).equals(files[0].buffer)).toBe(true);
  await page.getByLabel("Replace cover").setInputFiles("public/192.png");
  await page.getByText("Save changes").click();
  await expect(page.locator(".cover img")).toBeVisible();
  page.once("dialog", (d) => d.accept("Maritime"));
  await page.getByText("New collection", { exact: true }).click();
  await page.getByRole("link", { name: "Maritime" }).click();
  page.once("dialog", (d) => d.accept("Tides"));
  await page.getByLabel("Rename collection").click();
  await expect(page.locator("h1")).toHaveText("Tides");
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Delete collection").click();
  await expect(page.locator(".tile")).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Tides" })).toHaveCount(0);
});
test("persist local typography, edit bookmarks, verify downloaded notebook formats", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles((await books())[0]);
  await page.getByText("The Island Journal").first().click();
  await expect(page.locator("footer")).toContainText("Harbour");
  await page.getByLabel("Appearance").click();
  const separate = page.getByLabel("Use separate settings");
  await separate.click();
  await expect(separate).toBeChecked();
  await page.getByLabel("Typeface").selectOption("Atkinson Hyperlegible");
  await page.getByLabel("Layout").selectOption("Single");
  await page.getByLabel("Theme").selectOption("Sepia");
  await page.getByLabel("Focus line").check();
  await page.getByLabel("Animate page turns").check();
  await page.getByLabel("Use a physical page tilt").check();
  await page.getByLabel("Close", { exact: true }).click();
  await expect(page.locator(".focusline")).toBeVisible();
  await page.reload();
  await expect(page.locator("footer")).toContainText("Harbour");
  await expect(page.locator(".focusline")).toBeVisible();
  const frame = page.frames().find((f) => f.url().startsWith("blob:"))!;
  await expect
    .poll(() =>
      frame
        .locator("p")
        .first()
        .evaluate((el) => getComputedStyle(el).fontFamily),
    )
    .toContain("Atkinson");
  await page.getByLabel("Bookmark", { exact: true }).click();
  page.once("dialog", (d) => d.accept("Field entry"));
  await page.getByText("Edit", { exact: true }).click();
  await expect(page.getByText("Field entry")).toBeVisible();
  await page.getByLabel("Close", { exact: true }).click();
  await page.getByLabel("Library", { exact: true }).click();
  await page.getByRole("link", { name: "Notebook" }).click();
  await expect(page.getByText("Field entry")).toBeVisible();
  for (const format of ["JSON", "Obsidian", "Text", "Markdown"]) {
    await page.getByLabel("Export format").selectOption(format);
    const text = (await download(page, "Export")).toString();
    for (const value of [
      "Field entry",
      "Harbour",
      "M. River",
      "The Island Journal",
    ])
      expect(text).toContain(value);
    if (format === "JSON") expect(JSON.parse(text)[0].marks).toHaveLength(1);
  }
  page.once("dialog", (d) => d.accept());
  await page.getByText("Remove", { exact: true }).click();
  await expect(page.getByText("Keep a passage")).toBeVisible();
});
