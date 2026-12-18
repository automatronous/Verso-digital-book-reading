# Verso delivery plan
1. Inspect Node, Git, npm and upstream APIs. Pin engines and validate against installed sources.
2. Build Vite SPA with a persistent library, Dexie metadata and content-addressed OPFS with Blob fallback. Use Web Locks to serialize recovery and file writes. Commit metadata after file writes and collect unreferenced files after deletes.
3. Implement lazy engine adapters. Restore EPUB by Foliate CFI and PDF by page and viewport offset. Verify generated original EPUB and PDF fixtures in Chromium.
4. Design responsive library and reader, global and book settings and keyboard controls.
5. Add durable selections, notebook, search, local lookup and speech.
6. Precache static dependencies and implement checked portable backups.
7. Add experimental PDF views and activity measurements.
8. Exercise malicious content, offline, mobile, large documents and recovery. Review screenshots, audit packages and document deployment and limitations.

Prioritize preserving originals, readable text and reliable recovery over optional transformations. Never mark unverified behavior complete.

## Implementation decisions and sources

- [Foliate API and source](https://github.com/johnfactotum/foliate-js) plus installed epub.js, view.js, paginator.js and fixed-layout.js. Use our own restricted archive loader, pin 1.0.1, and check sandbox changes on every upgrade.
- [PDF.js examples](https://mozilla.github.io/pdf.js/examples/) plus installed display/api and text_layer declarations. Use a separate worker, local fonts, CMaps, WASM decoders and canvas plus text layers.
- [OPFS](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system) and [Dexie transactions](https://dexie.org/docs/Dexie/Dexie.transaction()). Collect staged orphans under a lock instead of relying on cross-store rollback.
- [Vite PWA](https://vite-pwa-org.netlify.app/guide/), [CSP](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy), [Tesseract local installation](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md), [Cloudflare routing](https://developers.cloudflare.com/pages/configuration/serving-pages/) and [response headers](https://developers.cloudflare.com/pages/configuration/headers/). Keep all worker and data paths on the same dedicated origin and allow normal service worker waiting.
