import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  projects: (["chromium", "firefox", "webkit"] as const).map((browserName) => ({
    name: browserName,
    use: {
      browserName,
      launchOptions:
        browserName === "webkit" && process.env.WEBKIT_PATH
          ? { executablePath: process.env.WEBKIT_PATH }
          : {},
    },
  })),
  timeout: 60000,
  use: {
    actionTimeout: 9000,
    baseURL: process.env.URL || process.env.DEV_URL || "http://127.0.0.1:5173",
    viewport: { width: 1280, height: 800 },
  },
  workers: 1,
});
