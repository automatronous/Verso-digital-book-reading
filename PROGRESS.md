# Validation ledger

## Tested milestones

- [x] Inspected README-only repository and tools. Node 22.23.1, npm 10.9.8, Git 2.56.1. Reference links and decisions are in IMPLEMENTATION_PLAN.md.
- [x] Foundation. Strict TypeScript, version 1 to 2 migration, preference persistence, Blob fallback and orphan recovery.
- [x] Engines. Generated original EPUB 3 and PDF books passed Chromium development-server smoke checks for import, metadata, navigation, script suppression and a remote image probe. Fixed a sanitizer regression that removed epub:type.
- [x] Library and reading. Desktop, tablet and mobile browser checks at 1280×800, 820×1024 and 390×844. Inspected screenshots and shortened a clipped search prompt. Editing, list mode, duplicate cancellation, collection creation and assignment, status and completion count tested.
- [x] Productivity. EPUB search, typography, notes, bookmarks and restored chapter, offline dictionary, highlights, PDF search and text layers. Highlight toolbar now waits for IndexedDB completion before closing.
- [x] Offline and recovery. Closed original page and opened a fresh page offline, cleaned an interrupted OPFS write, imported an EPUB and saved a highlight. Offline PDF reload at page 235. Verified ZIP replacement, malformed ZIP rejection, quota error and deletion cleanup.
- [x] Advanced PDF views. Tested rotation, normalized highlights, Smart Fit, experimental reflow, current-page local OCR and bounded page canvases. Unit tested inactivity and hidden-tab accounting.
- [x] Local release checks. TypeScript, ESLint, 8 Vitest tests across 2 files and 9 production-preview Playwright tests passed. Final Chromium suite took 27.7 s. Axe checked the empty tablet library with selected A/AA tags. Production build generated 256 precache entries, 19,563.06 KiB. npm audit reported zero vulnerabilities after a build-only glob override. Checked both emitted Foliate frame scripts for the sandbox permission change. No push or deployment.

## Performance observations

Single headless Chromium run on the development machine with local production preview. Test timers start before Playwright transfers the file and include hashing, metadata, storage, and clicking the newly imported tile. The 300-page, 71,498-byte text PDF reached the first text layer in 412 ms. The 18-page, 25,342,922-byte JPEG-heavy PDF reached the first text layer and nonwhite pixels in 3,197 ms. Two page canvases were mounted after advancing the spread. PDF.js separately creates a hidden text-measurement canvas. Fixtures are regenerated, so timings and sizes will vary. These checks do not measure peak memory or predict phone performance.

[Library](docs/screenshots/home.png) · [Imported books](docs/screenshots/books.png) · [EPUB](docs/screenshots/reader.png) · [Mobile](docs/screenshots/mobile.png) · [PDF search](docs/screenshots/pdf.png)

## Remaining release work

- [ ] Test real iOS Safari, Firefox, touch gestures, screen readers, low-memory hardware and installation after browser restart. Axe coverage is limited.
- [ ] Exercise more EPUB 2, fixed layout, RTL, embedded media, complex PDF, password, local speech and backup merge fixtures. No multi-gigabyte, long-running session, crash-injection or thousands-of-books benchmark has run.
- [ ] Review hostile archives and browser decoder resource use independently. Improve streaming exports and mixed-layout text reconstruction. See SECURITY.md and README.md for scope.
- [ ] Optional physical page turns and a trustworthy personal reading speed estimate are absent. Remaining-time estimates use section sizes.
