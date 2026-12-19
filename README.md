# Verso

Verso is a private EPUB and PDF reader for modern browsers. Import your own books, read offline, mark passages and take your library with you in a ZIP archive. No account, API key or application server is required. This is a working local-first release candidate. See [the validation ledger](PROGRESS.md) for the tested scope.

## Quick start

Use Node 22.13 or newer on the 22 line, or a compatible Node 24 release. Development used Node 22.23.1 and npm 10.9.8.

```sh
npm ci
npm run dev
```

Use the displayed localhost URL. Import a PDF or EPUB using **Import books** or drop files into the library. Use the three-dot menu on a book to edit its details, assign collections, mark completion, save the original or delete it. Use **Settings & backup** to check storage and save an archive.

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

The predev and prebuild scripts generate local dictionary, font support, OCR and attribution assets from pinned packages. Development and preview use different origins. A library under one port or hostname is invisible to another. Use backup and restore to transfer it.

## Reading

- Grid and list layouts, favourites, search, format and status filters, history and custom collections. The library mounts 60 tiles at a time. Cover art lives separately from metadata.
- Foliate-js renders EPUBs in sandboxed frames. The reader supports contents, internal links, text search, font and spacing adjustments, light and dark palettes, custom colours, columns and scrolled layout. Fixed-layout controls are restricted by engine capability.
- PDF.js renders original pages with selectable text, contents, thumbnails, text search, zoom, rotation and a bounded set of mounted canvases. Smart Fit crops an adjustable percentage from the edges. Reflow reconstructs plain paragraphs using text order, vertical gaps and font height. Always check the original. The Options menu runs local English OCR for the current page only.
- Select text to highlight, add notes, copy, look up an English word or listen using a browser-reported local voice. Notebook exports text, JSON, Markdown or Markdown with Obsidian block references. Bookmarks can be renamed in the reader notebook.
- Arrow keys and Page Up/Down turn pages. B creates a bookmark, F opens search, A opens appearance, Space toggles controls, and Escape shows them. Tap the central reading area to hide controls when tap navigation is enabled. Reader preferences are global unless the book-specific switch is enabled.
- Statistics show recorded active time, goals, recent activity, completion status and per-book totals. The clock samples every ten seconds and pauses in hidden tabs or after two idle minutes. These are activity measurements, not proof of reading. Statistics estimates words per minute after five qualifying forward turns within paginated EPUB sections. It uses the median of samples from your library, retaining up to 30 per book. Whitespace-based word counts work best with space-separated languages. EPUB remaining minutes still use rough section sizes.

## Architecture

| Module | Responsibility |
| --- | --- |
| src/main.tsx and route components | React, strict TypeScript, React Router, Zustand notifications, Dexie live queries |
| src/components and src/style.css | Responsive controls, native dialogs, Tailwind CSS, Motion, Lucide and local fonts |
| src/engines/types.ts | Shared engine contract, typography and colours |
| src/engines/flow.ts and epub.ts | Foliate-js 1.0.1, safe resource loading, CFI positions and overlays |
| src/engines/pages.ts and pdf.ts | PDF.js 6.5.438 worker, render cancellation, text layers, page-relative annotations |
| src/db.ts and model.ts | Dexie schema, OPFS, IndexedDB fallback and Zod record validation |
| src/services | Streaming worker SHA-256, imports, archive checks, activity and dictionary |
| assets.mjs and vite.config.ts | Local assets, Vite bundles, CSP, sandbox transform and Workbox precache |

Edit src/brand.ts for the displayed name and manifest. Replace public/icon.svg and its PNG sizes for a new identity. The storage namespace is stable across name changes. Another format would require a metadata loader, format schema change and adapter implementing ReaderEngine. Future sync should operate on repository records and stable IDs outside the renderer.

## Local storage and recovery

Dexie v1 stores book records including progress and optional overrides, file references, covers, marks including notes, collections and preferences. Version 2 adds a collection index and session history. Original bytes are addressed by SHA-256 in an OPFS subdirectory or an IndexedDB Blob with an ArrayBuffer fallback when Blob storage fails with UnknownError. Duplicate entries share the original. Imports run sequentially to reduce memory pressure.

Where available, Web Locks serialize import, deletion, archive operations and startup recovery across tabs. Originals are staged before committing book and cover records. Deletion commits metadata before garbage collection. On startup, unreferenced file records and orphaned OPFS hashes are collected. Keep a single tab open for destructive operations. A persistence request is a best effort. **Clearing browser storage, private browsing, eviction, or losing a device can erase the entire library.**

## Backup

Export downloads an unencrypted version 1 ZIP with manifest.json, checksum, books keyed by content hash and covers keyed by book ID. It includes settings, goals, history, collections, marks and reading positions. Store it separately. Test restoration in a different browser profile before removing any originals.

Merge imports unseen hashes, keeping local entries, their notes and local preferences. Replace asks before replacing metadata. Restores check version, schema, references, hashes and file signatures before committing metadata in one transaction. Files are processed individually. ZIP output still uses a browser Blob and can exhaust memory on large collections. A damaged local original with an existing file record may require restoring into a fresh profile.

## Offline and deployment

Deploy the **dist** directory at the root of a dedicated HTTPS origin. For Cloudflare Pages use the Vite preset, build command `npm run build`, output directory `dist` and Node 22.23.1. Keep the generated _headers file, root-scoped sw.js, manifest, worker files and local assets. Use the Pages SPA fallback with no top-level 404.html. Check direct navigation to /Notebook and /read paths, MIME types and CSP on the deployed host before sharing. No deployment is required for localhost use.

The production service worker precaches the shell, fonts, engines, dictionary and OCR resources. Allow the first installation to finish online. Updates use the normal waiting lifecycle and activate after existing tabs close. Development mode does not install this worker. Installation UI, storage persistence, speech and fullscreen vary between browsers. Modern IndexedDB, secure contexts, workers, Blob URLs, WebAssembly and compression streams are expected. See [the audit](AUDIT.md) for Chromium, Firefox and Playwright WebKit coverage on Fedora. Safari and iOS still need device testing.

## Verification

```sh
npx tsc --noEmit
npm run lint
npm test
npm audit
npx playwright install chromium --only-shell
npx playwright install firefox webkit
# Optional public compatibility corpus
bash scripts/audit-books.sh
npm run build
npm run preview -- --host 127.0.0.1
```

In a second terminal run the full suite against preview.

```sh
export URL=http://127.0.0.1:4173
npm run e2e
LIFECYCLE=1 npx playwright test tests/lifecycle.spec.ts
METRICS=1 npx playwright test tests/metrics.spec.ts --project=chromium
```

With URL unset, npm run e2e targets an existing development server at 127.0.0.1 on port 5173 and skips the production-only offline check. Tests generate original EPUB and PDF fixtures and capture screenshots under test-results. The automated accessibility scan covers the empty tablet library. It does not establish WCAG conformance.

## Limitations and next steps

- EPUB compatibility depends on the upstream engine and sanitizer. Scripted content, embedded media, encrypted resources and external navigation are disabled. Footnote links use in-book navigation. Scrolling follows Foliate sections. Some publisher styling and malformed XHTML may fail.
- PDF reflow is experimental and text-only. Complex columns, images, equations, annotations and table structure may be lost in that view. Use Original for visual fidelity and highlighting. PDF search returns one result per matching page and marks matching text runs. Scanned pages require manual OCR. OCR does not create a permanent searchable layer.
- English WordNet provides definitions for base forms. Pronunciation data is unavailable. Spoken sentence highlighting is in the speech panel. Voice and password workflows need broader device testing.
- The optional physical effect is a short page tilt. Reduced motion disables it. The speed estimate has no human calibration. DRM and sync are unsupported. Next priorities include Safari, screen readers, multilingual books, password-protected PDFs, streaming exports and low-memory hardware.

See [SECURITY.md](SECURITY.md) for limits, trust boundaries and residual risks. Runtime licence notices are generated in public/local/notices.txt and linked in Settings. Fonts are bundled via Fontsource. WordNet is distributed under the Princeton licence included in public/local/wordnet.txt. PDF.js font, colour profile and decoder notices accompany their files. OCR uses Tesseract.js and English trained data. The default fixtures use original text and imagery. Optional downloaded books retain their own licences and stay outside Git.
