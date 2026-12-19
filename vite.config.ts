import { brand } from "./src/brand.ts";
import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { readFileSync } from "node:fs";
const headers = {
  "X-Frame-Options": "DENY",
  "Content-Security-Policy": readFileSync("public/_headers", "utf8")
    .split("Policy: ")[1]
    .split("\n")[0],
};
export default defineConfig({
  server: { headers },
  preview: { headers },
  optimizeDeps: { exclude: ["foliate-js"] },
  build: {
    rolldownOptions: {
      onwarn(warning, warn) {
        if (warning.code !== "MODULE_LEVEL_DIRECTIVE") warn(warning);
      },
    },
  },
  plugins: [
    {
      name: "sandbox-foliate",
      enforce: "pre",
      transform(code, id) {
        if (/foliate-js\/(paginator|fixed-layout)\.js/.test(id)) {
          if (!code.includes("allow-same-origin allow-scripts"))
            throw Error("Review Foliate sandbox");
          return code.replaceAll(
            "allow-same-origin allow-scripts",
            "allow-same-origin",
          );
        }
      },
    },
    tailwind(),
    VitePWA({
      manifest: {
        name: brand,
        short_name: brand,
        display: "standalone",
        start_url: "/",
        theme_color: "#fbfaf7",
        background_color: "#fbfaf7",
        icons: [192, 512].map((i) => ({
          src: "/" + i + ".png",
          sizes: i + "x" + i,
          type: "image/png",
        })),
      },
      workbox: {
        globPatterns: [
          "**/*.{js,mjs,html,woff2,css,png,svg,txt,bcmap,pfb,ttf,wasm,icc,gz,bin}",
        ],
        maximumFileSizeToCacheInBytes: 12000000,
      },
    }),
  ],
});
