import { test, expect } from "@playwright/test";
import { books } from "./books";
if (process.env.METRICS)
  test("isolated reader measurements", async ({
    page,
    browserName,
    context,
  }) => {
    test.skip(browserName !== "chromium");
    test.setTimeout(180000);
    const cdp = await context.newCDPSession(page);
    const heap = async () => {
      await cdp.send("HeapProfiler.collectGarbage");
      return Math.round(
        (await cdp.send("Runtime.getHeapUsage")).usedSize / 1024,
      );
    };
    const pdf = (await books(300))[1];
    const start = Date.now();
    await page.goto("/");
    await page.getByText("Your library awaits").waitFor();
    const startup = Date.now() - start;
    const base = await heap();
    const begin = Date.now();
    await page.locator("input[type=file]").first().setInputFiles(pdf);
    await page.getByText("The Coast").first().waitFor();
    const imported = Date.now();
    await page.getByText("The Coast").first().click();
    const span = page.locator(".textLayer").first();
    await expect(span).toHaveText("Field notes on tide 1");
    const reading = Date.now();
    const times: number[] = [];
    const opened = await heap();
    for (let n = 3; n <= 201; n += 2) {
      const t = Date.now();
      await page.keyboard.press("ArrowRight");
      await expect(span).toHaveText("Field notes on tide " + n);
      times.push(Date.now() - t);
    }
    const after = await heap();
    await page.getByLabel("Library", { exact: true }).click();
    await page.getByText("The Coast").first().waitFor();
    const closed = await heap();
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const req = indexedDB.open("verso");
          req.onsuccess = () => {
            const tx = req.result.transaction("books", "readwrite");
            const store = tx.objectStore("books");
            const first = store.openCursor();
            first.onsuccess = () => {
              for (let n = 1; n < 1000; n++)
                store.add({
                  ...first.result!.value,
                  id: crypto.randomUUID(),
                  title: "Test entry " + n,
                });
            };
            tx.oncomplete = () => {
              req.result.close();
              resolve();
            };
            tx.onabort = () => reject(tx.error);
          };
        }),
    );
    const reload = Date.now();
    await page.reload();
    await expect(page.locator(".tile")).toHaveCount(60);
    times.sort((a, b) => a - b);
    console.log(
      JSON.stringify({
        startup,
        import: imported - begin,
        open: reading - imported,
        median: times[49],
        p95: times[94],
        base,
        opened,
        after,
        closed,
        thousand: Date.now() - reload,
      }),
    );
  });
