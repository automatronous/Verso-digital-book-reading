import { test, expect } from "@playwright/test";
import { books } from "./books";
test("read originals", async ({ page }) => {
  page.on("pageerror", (e) => console.log(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 220));
  });
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("example.invalid")) requests.push(r.url());
  });
  await page.goto("/");
  await page.getByText("Your library awaits").waitFor();
  await page.waitForTimeout(350);
  await page.screenshot({ path: "test-results/home.png" });
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles(await books());
  await page.getByText("The Coast").first().click({ timeout: 10000 });
  await expect(page.locator(".textLayer").first()).toContainText("tide 1");
  await page.getByLabel("Contents", { exact: true }).click();
  await page.getByLabel("Location").fill("2");
  await page.getByText("Go", { exact: true }).click();
  await expect(page.locator(".textLayer").first()).toContainText("tide 2");
  await page.getByLabel("Library", { exact: true }).first().click();
  await page.getByText("The Island Journal").first().click();
  await expect(page.locator("footer")).toContainText("Harbour");
  await page.getByLabel("Contents", { exact: true }).click();
  await page.getByLabel("Location").fill("2");
  await page.getByText("Go", { exact: true }).click();
  await expect(page.locator("footer")).toContainText("Arrival");
  expect(await page.evaluate(() => Reflect.get(window, "hacked"))).toBeFalsy();
  await page.screenshot({ path: "test-results/reader.png" });
  expect(requests).toEqual([]);
});
test("EPUB settings, annotation persistence and search", async ({ page }) => {
  await page.goto("/");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles((await books())[0]);
  await page.getByText("The Island Journal").first().click();
  await expect(page.locator("footer")).toContainText("Harbour");
  await page.getByLabel("Contents", { exact: true }).click();
  await page.getByRole("button", { name: "Arrival" }).click();
  await expect(page.locator("footer")).toContainText("Arrival");
  await page.getByLabel("Appearance").click();
  await page.getByLabel(/Font size/).fill("26");
  await page.getByLabel("Close", { exact: true }).click();
  await expect(page.locator("footer")).toContainText("Arrival");
  const chapter = page.frames().find((f) => f.url().startsWith("blob:"))!;
  await chapter
    .locator("p")
    .first()
    .evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      const s = getSelection()!;
      s.removeAllRanges();
      s.addRange(r);
    });
  page.once("dialog", (d) => d.accept("Read again"));
  await page.getByLabel("Add note").click();
  await page.getByLabel("Bookmark", { exact: true }).click();
  await expect(page.getByText("Read again")).toBeVisible();
  await page.waitForTimeout(350);
  await page.reload();
  await expect(page.locator("footer")).toContainText("Arrival");
  await page.getByLabel("Notebook").click();
  await expect(page.getByText("Read again")).toBeVisible();
  await page.getByLabel("Close", { exact: true }).click();
  await page.getByLabel("Search", { exact: true }).click();
  await page.getByLabel("Search book").fill("heron");
  await page.getByText("Find", { exact: true }).click();
  await expect(
    page.getByRole("dialog").getByText(/heron/).first(),
  ).toBeVisible();
});
test("library recovery, collection, duplicate and replace", async ({
  page,
}) => {
  await page.goto("/");
  const input = page.locator("input[type=file]").first();
  const [file] = await books();
  await input.setInputFiles({ ...file, buffer: Buffer.from("bad") });
  await expect(page.getByRole("alert")).toContainText("Invalid file");
  await page.getByRole("alert").click();
  await input.setInputFiles(file);
  await page.getByText("The Island Journal").first().waitFor();
  page.once("dialog", (d) => d.dismiss());
  const duplicate = page.waitForEvent("dialog");
  await input.setInputFiles(file);
  expect((await duplicate).message()).toContain("Already");
  await expect(page.locator(".tile")).toHaveCount(1);
  page.once("dialog", (d) => d.accept("On water"));
  await page.getByText("New collection", { exact: true }).click();
  await page.getByLabel("Book details").click();
  await page.getByLabel("On water").check();
  await page.getByText("Save changes").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("link", { name: "On water" }).click();
  await expect(page.locator(".tile")).toHaveCount(1);
  await page.getByText("Settings & backup").click();
  const pending = page.waitForEvent("download");
  await page.getByText("Export backup").click();
  const filePath = await (await pending).path();
  await page.getByLabel("Close", { exact: true }).click();
  await page.getByLabel("Book details").click();
  page.once("dialog", (d) => d.accept());
  await page.getByText("Delete", { exact: true }).click();
  await expect(page.locator(".tile")).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise<number>((resolve, reject) => {
            const req = indexedDB.open("verso");
            req.onsuccess = () => {
              const read = req.result
                .transaction("files")
                .objectStore("files")
                .count();
              read.onsuccess = () => {
                resolve(read.result);
                req.result.close();
              };
            };
            req.onerror = () => reject(req.error);
          }),
      ),
    )
    .toBe(0);
  if (
    await page.evaluate(() =>
      navigator.storage.getDirectory().then(
        () => true,
        () => false,
      ),
    )
  )
    expect(
      await page.evaluate(async () => {
        const dir = await (
          await navigator.storage.getDirectory()
        ).getDirectoryHandle("verso");
        return (
          await (dir as unknown as { keys(): AsyncIterator<string> })
            .keys()
            .next()
        ).done;
      }),
    ).toBe(true);
  await page.getByText("Settings & backup").click();
  await page.getByLabel("Restore mode").selectOption("Replace");
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Restore archive").setInputFiles(filePath);
  await expect(page.getByRole("status")).toContainText("1 restored");
  await page.getByLabel("Close", { exact: true }).click();
  await page.getByText("The Island Journal").first().click();
  await expect(page.locator("footer")).toContainText("Harbour");
});
test("mobile and bounded large PDF, search, position, offline", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByText("Your library awaits").waitFor();
  if (process.env.URL)
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForTimeout(400);
  await page.screenshot({ path: "test-results/mobile.png" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  const file = (await books(300))[1],
    start = Date.now();
  await page.locator("input[type=file]").first().setInputFiles(file);
  await page.getByText("The Coast").first().click();
  await expect(page.locator(".textLayer")).toContainText("tide 1");
  console.log(
    "300 pages, bytes, import to text ms",
    file.buffer.length,
    Date.now() - start,
  );
  await page.getByLabel("Search", { exact: true }).click();
  await page.getByLabel("Search book").fill("tide 235");
  await page.getByText("Find", { exact: true }).click();
  await page
    .getByRole("dialog")
    .getByText(/tide 235/)
    .click();
  await expect(page.locator(".textLayer")).toContainText("tide 235");
  await page.screenshot({ path: "test-results/pdf.png" });
  await page.getByLabel("Appearance").click();
  await page.getByLabel("Layout").selectOption("Scroll");
  await page.getByLabel("Close", { exact: true }).click();
  await page.waitForTimeout(500);
  expect(await page.locator(".sheet canvas").count()).toBeLessThan(6);
  if (process.env.URL) await context.setOffline(true);
  await page.reload();
  await expect(page.locator("footer")).toContainText("Page 235");
  await expect(
    page.locator(".textLayer").filter({ hasText: "tide 235" }),
  ).toBeVisible();
});
test("PDF notes, rotation, smart fit, reflow and local OCR", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles((await books())[1]);
  await page.getByText("The Coast").first().click();
  await page
    .locator(".textLayer span")
    .first()
    .evaluate((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      getSelection()!.addRange(r);
    });
  await page.getByLabel("Highlight yellow").click();
  await expect(page.locator(".ink").first()).toBeVisible();
  await page.getByLabel("Appearance").click();
  await page.getByLabel("PDF mode").selectOption("Smart Fit");
  await page.getByText("Rotate 90°").click();
  await expect(page.locator(".ink").first()).toBeVisible();
  await page.getByLabel("PDF mode").selectOption("Reflow");
  await expect(page.locator(".reflow")).toContainText("Field notes");
  await page.getByLabel("Close", { exact: true }).click();
  await page.getByText(/Experimental · Original/).click();
  await page.getByLabel("Options", { exact: true }).click();
  await page.getByText("Recognize this page offline").click();
  await expect(page.getByLabel("Recognized text")).toHaveValue(/tide/i, {
    timeout: 15000,
  });
});
test("tablet accessibility and quota failure", async ({ page }) => {
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  await page.setViewportSize({ width: 820, height: 1024 });
  await page.goto("/");
  await page.getByText("Your library awaits").waitFor();
  await page.locator(".empty").evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((a) => a.finished));
  });
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    result.violations.map((v) => [
      v.id,
      v.nodes.map((n) => [n.target, n.failureSummary]),
    ]),
  ).toEqual([]);
  await page.evaluate(() => {
    Object.defineProperty(
      Object.getPrototypeOf(navigator.storage),
      "estimate",
      { value: async () => ({ quota: 1, usage: 1 }) },
    );
  });
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles((await books())[0]);
  await expect(page.getByRole("alert")).toContainText("Insufficient");
  await expect(page.locator(".tile")).toHaveCount(0);
});
test("offline cold navigation, interrupted writes, lookup and notes", async ({
  page,
  context,
}) => {
  test.skip(!process.env.URL, "requires production service worker");
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  const key = "b".repeat(64);
  const opfs = await page.evaluate(() =>
    navigator.storage.getDirectory().then(
      () => true,
      () => false,
    ),
  );
  if (opfs)
    await page.evaluate(async (key) => {
      const dir = await (
        await navigator.storage.getDirectory()
      ).getDirectoryHandle("verso", { create: true });
      await dir.getFileHandle(key, { create: true });
    }, key);
  await context.setOffline(true);
  const offline = await context.newPage();
  await page.close();
  await offline.goto("/");
  await offline.getByText("Your library awaits").waitFor();
  if (opfs)
    await expect
      .poll(() =>
        offline.evaluate(async (key) => {
          const dir = await (
            await navigator.storage.getDirectory()
          ).getDirectoryHandle("verso");
          return dir.getFileHandle(key).then(
            () => true,
            () => false,
          );
        }, key),
      )
      .toBe(false);
  await offline
    .locator("input[type=file]")
    .first()
    .setInputFiles((await books())[0]);
  await offline.getByText("The Island Journal").first().click();
  await expect(offline.locator("footer")).toContainText("Harbour");
  const chapter = offline.frames().find((f) => f.url().startsWith("blob:"))!;
  await chapter
    .locator("p")
    .first()
    .evaluate((el) => {
      const r = document.createRange();
      r.setStart(el.firstChild!, 4);
      r.setEnd(el.firstChild!, 9);
      const s = getSelection()!;
      s.removeAllRanges();
      s.addRange(r);
    });
  await offline.getByLabel("Dictionary").click();
  await expect(offline.locator(".selection")).toContainText("noun");
  await offline.getByLabel("Highlight yellow").click();
  await expect(offline.locator(".selection")).toHaveCount(0);
  await offline.reload();
  await expect(offline.locator("footer")).toContainText("Harbour");
  await offline.getByLabel("Notebook").click();
  await expect(offline.getByRole("dialog")).toContainText("heron");
});
test("invalid backup preserves library, metadata, status and list view", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles(await books());
  await expect(page.getByText("L. Shore")).toBeVisible();
  await expect(page.locator(".info").getByText("M. River")).toBeVisible();
  await page.screenshot({ path: "test-results/books.png" });
  await page.getByText("Settings & backup").click();
  await page.getByLabel("Restore mode").selectOption("Replace");
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Restore archive").setInputFiles({
    name: "damaged.zip",
    mimeType: "application/zip",
    buffer: Buffer.from("bad data"),
  });
  await expect(page.getByRole("status")).toContainText(/Error/i);
  await page.getByLabel("Close", { exact: true }).click();
  await expect(page.locator(".tile")).toHaveCount(2);
  await page.getByLabel("List view").click();
  await page.getByLabel("Book details").first().click();
  await page.getByLabel("title", { exact: true }).fill("Study journal");
  await page.getByLabel("Reading status").selectOption("Completed");
  await page.getByText("Save changes").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".rows")).toContainText("Study journal");
  await page.getByText("Statistics", { exact: true }).click();
  await expect(page.getByText("Completed").first()).toContainText("1");
});

test("image-heavy PDF opens, renders and turns pages", async ({ page }) => {
  const { PDFDocument } = await import("pdf-lib");
  const { randomBytes } = await import("node:crypto");
  const { default: sharp } = await import("sharp");
  const doc = await PDFDocument.create();
  doc.setTitle("Image study");
  for (let n = 0; n < 18; n++) {
    const image = await sharp(randomBytes(1200 * 1600 * 3), {
      raw: { width: 1200, height: 1600, channels: 3 },
    })
      .jpeg({ quality: 86 })
      .toBuffer();
    const jpg = await doc.embedJpg(image);
    const sheet = doc.addPage([600, 800]);
    sheet.drawImage(jpg, { width: 600, height: 800 });
    sheet.drawText("Sample " + (n + 1), { x: 10, y: 16 });
  }
  const buffer = Buffer.from(await doc.save());
  await page.goto("/");
  await page.getByText("Your library awaits").waitFor();
  const start = Date.now();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({ name: "images.pdf", mimeType: "application/pdf", buffer });
  await page.getByText("Image study").first().click();
  await expect(page.locator(".textLayer").first()).toContainText("Sample 1");
  await expect
    .poll(() =>
      page
        .locator(".sheet canvas")
        .first()
        .evaluate(
          (c) =>
            (c as HTMLCanvasElement)
              .getContext("2d")!
              .getImageData(50, 50, 10, 10)
              .data.filter((v) => v > 0 && v < 255).length,
        ),
    )
    .toBeGreaterThan(0);
  console.log(
    "JPEG document bytes, import to first text and nonwhite pixels ms",
    buffer.length,
    Date.now() - start,
  );
  await page.getByLabel("Next", { exact: true }).click();
  await expect(page.locator(".textLayer").first()).toContainText("Sample 3");
  expect(await page.locator(".sheet canvas").count()).toBe(2);
});
test("even spread stops on the last pair and keyboard still works after click", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles((await books(4))[1]);
  await page.getByText("The Coast").first().click();
  await expect(page.locator(".textLayer")).toHaveCount(2);
  await page.getByLabel("Next", { exact: true }).click();
  await expect(page.locator(".textLayer").first()).toContainText("tide 3");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".textLayer")).toHaveCount(2);
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".textLayer").first()).toContainText("tide 1");
});
test("EPUB anchor survives OLED, font and viewport changes", async ({
  page,
}, info) => {
  await page.goto("/");
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles((await books())[0]);
  await page.getByText("The Island Journal").first().click();
  await expect(page.locator("footer")).toContainText("Harbour");
  await page.waitForTimeout(450);
  const chapter = page.frames().find((f) => f.url().startsWith("blob:"))!;
  const visible = () =>
    chapter.locator("p").evaluateAll((ps) => {
      const frame = window.frameElement!;
      const left = frame.getBoundingClientRect().left;
      const clip = frame.closest("#container")!.getBoundingClientRect();
      return ps.flatMap((p, i) => {
        const range = document.createRange();
        range.selectNodeContents(p);
        return [...range.getClientRects()].some(
          (r) =>
            r.width > 0 &&
            r.left + left >= clip.left &&
            r.left + left < clip.right &&
            r.top < innerHeight &&
            r.bottom > 0,
        )
          ? [i]
          : [];
      });
    });
  const first = await visible();
  await page.getByLabel("Next", { exact: true }).click();
  await page.waitForTimeout(400);
  const second = await visible();
  // A paragraph may break across columns, but no paragraph may disappear.
  const seen = new Set([...first, ...second]);
  expect(seen.size).toBe(Math.max(...seen) + 1);
  expect(second[0]).toBeGreaterThanOrEqual(first.at(-1)!);

  await page.screenshot({ path: info.outputPath("spread.png") });
  const [anchor] = await visible();
  expect(anchor).toBeGreaterThan(0);
  await page.getByLabel("Appearance").click();
  await page.getByLabel("Theme").selectOption("Dark");
  await expect
    .poll(() =>
      chapter
        .locator("body")
        .evaluate((el) => getComputedStyle(el).backgroundColor),
    )
    .toBe("rgb(34, 38, 41)");
  await page.getByLabel("Theme").selectOption("OLED");
  await page.getByLabel(/Font size/).fill("23");
  await page.getByLabel("Close", { exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(650);
  await page.screenshot({ path: info.outputPath("oled.png") });

  expect(await visible()).toContain(anchor);
  expect(
    await chapter
      .locator("body")
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe("rgb(0, 0, 0)");
  await page.mouse.click(195, 410);
  await expect(page.getByLabel("Show controls")).toBeVisible();
  await page.getByLabel("Show controls").click();
});
