import { test, expect } from "@playwright/test";
import { books } from "./books";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import type { AddressInfo } from "node:net";
if (process.env.LIFECYCLE)
  test("updating a real service worker waits for reader close, then opens offline", async ({
    page,
    context,
  }) => {
    let revision = 0;
    const mime: Record<string, string> = {
      ".html": "text/html",
      ".js": "text/javascript",
      ".mjs": "text/javascript",
      ".css": "text/css",
      ".svg": "image/svg+xml",
      ".json": "application/json",
      ".webmanifest": "application/manifest+json",
    };
    const server = createServer((req, res) => {
      const path = new URL(req.url!, "http://localhost").pathname;
      const file = path === "/" ? "/index.html" : path;
      try {
        const content = readFileSync("dist" + file);
        res.setHeader(
          "Content-Type",
          mime[extname(file)] ?? "application/octet-stream",
        );
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("X-Frame-Options", "DENY");
        res.setHeader(
          "Content-Security-Policy",
          readFileSync("public/_headers", "utf8")
            .split("Policy: ")[1]
            .split("\n")[0],
        );
        res.end(
          file === "/sw.js"
            ? content.toString() + "\n// revision " + revision
            : content,
        );
      } catch {
        res.writeHead(404).end();
      }
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const url = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
    try {
      await page.goto(url);
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      await page.reload();
      await page
        .locator("input[type=file]")
        .first()
        .setInputFiles((await books())[1]);
      await page.getByText("The Coast").first().click();
      await expect(page.locator(".textLayer").first()).toContainText("tide 1");
      revision++;
      await page.evaluate(async () => {
        await (await navigator.serviceWorker.ready).update();
      });
      await expect
        .poll(() =>
          page.evaluate(
            async () => !!(await navigator.serviceWorker.ready).waiting,
          ),
        )
        .toBeTruthy();
      await page.keyboard.press("ArrowRight");
      await expect(page.locator(".textLayer").first()).toContainText("tide 3");
      await page.waitForTimeout(450);
      const reader = page.url();
      await page.close();
      await context.setOffline(true);
      const reopened = await context.newPage();
      await reopened.goto(reader);
      await expect(reopened.locator(".textLayer").first()).toContainText(
        "tide 3",
      );
      await expect
        .poll(() =>
          reopened.evaluate(
            async () => !!(await navigator.serviceWorker.ready).waiting,
          ),
        )
        .toBeFalsy();
    } finally {
      server.closeAllConnections();
      server.close();
    }
  });
if (process.env.LIFECYCLE && process.env.URL)
  test("persistent profile recovers after refresh and browser exit during file staging", async ({
    browserName,
    baseURL,
  }, info) => {
    test.skip(
      browserName !== "chromium",
      "Requires writable OPFS in a persistent profile",
    );
    const { chromium } = await import("@playwright/test");
    const profile = info.outputPath("profile");
    const launch = () => chromium.launchPersistentContext(profile, { baseURL });
    let context = await launch();
    try {
      let page = await context.newPage();
      await page.goto("/");
      const [epub, pdf] = await books();
      await page.locator("input[type=file]").first().setInputFiles(epub);
      await page.getByText("The Island Journal").first().waitFor();
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
      for (const mode of ["reload", "exit"]) {
        await page.evaluate(() => {
          const open = FileSystemFileHandle.prototype.createWritable;
          FileSystemFileHandle.prototype.createWritable = async function (
            options,
          ) {
            const writer = await open.call(this, options);
            await writer.write(new Uint8Array([0, 1, 2]));
            document.documentElement.dataset.staged = "yes";
            return await new Promise<FileSystemWritableFileStream>(() => {});
          };
        });
        await page.locator("input[type=file]").first().setInputFiles(pdf);
        await expect(page.locator("html")).toHaveAttribute(
          "data-staged",
          "yes",
        );
        if (mode === "reload") await page.reload();
        else {
          await context.close();
          context = await launch();
          await context.setOffline(true);
          page = await context.newPage();
          await page.goto("/");
        }
        await expect(page.locator(".tile")).toHaveCount(1);
        await expect
          .poll(() =>
            page.evaluate(async () => {
              const dir = await (
                await navigator.storage.getDirectory()
              ).getDirectoryHandle("verso");
              let count = 0;
              for await (const name of (
                dir as unknown as { keys(): AsyncIterable<string> }
              ).keys())
                if (name) count++;
              return count;
            }),
          )
          .toBe(1);
      }
      await page.getByText("The Island Journal").first().click();
      await expect(page.locator("footer")).toContainText("Harbour");
    } finally {
      await context.close();
    }
  });
