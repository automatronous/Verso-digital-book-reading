# Validation ledger

## Initial implementation milestones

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

## Phase 2 audit

See [AUDIT.md](AUDIT.md) for the browser matrix, evidence, limits and measurement protocol.

- [x] Reproduced a Firefox development import failure and tested module-worker loading with an independent digest check.
- [x] Added WebKit storage compatibility and runtime frame checks, upstream renderer fingerprints and final bundle assertions.
- [x] Checked failure recovery for simultaneous tabs, forced transaction aborts, failed migration and staged-file interruptions. Verified service worker waiting and offline opening after update on all three Playwright engines.
- [x] Reviewed reading screenshots. Corrected PDF spread bounds and EPUB tap coordinates. Added optional page tilt and a sample-based EPUB estimate with unit tests.
- [x] All 11 public inputs passed smoke checks on both builds in three engines. Production passed 84 main cases and 3 additional speed checks. Development passed 84 distinct cases across runs with 3 offline cases reserved for production. See AUDIT.md for reruns.
- [x] Measured a 100-turn run and 1,000 metadata entries in Chromium. Recorded heap retention and limits.
- [x] Strict type checking, ESLint, 10 unit and integration tests, production build, renderer checks and npm audit passed. The build generated 257 precache entries, 19,566.52 KiB.
- [ ] Verify real Safari, iOS, stock Firefox, screen readers, gestures, voices, password handling, RTL, footnotes and language-specific pacing.
- [ ] Profile long sessions and many distinct covers on low-memory hardware. Exercise hard crashes, disk pressure and large backup merges. Arrange independent security review.
