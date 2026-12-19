# Verso hardening audit

## Firefox import incident

Reproduced the reported “File worker failed” in Playwright Firefox on Fedora using the Vite development server and Project Gutenberg's Calculus Made Easy PDF. Production preview imported the same file. The reproduction used a clean browser profile. The original user's file, profile and browser logs were unavailable.

The worker constructor defaulted to classic mode. Vite served the development hashing entry with worker_file and type=classic parameters, a classic worker environment bootstrap and a static ECMAScript import of @noble/hashes. Parsing failed before the message handler could process the file. The generic onerror discarded diagnostics. Production bundling resolved the import ahead of time, masking the problem. Both formats share this path. PDF.js, file permissions, OPFS, the contents of the PDF and CSP were outside the failing step.

The constructor now specifies module mode. Malformed replies, worker errors and failed transfers terminate the worker with a hashing-specific error. The regression in tests/import.spec.ts observes the constructor option and compares the persisted digest with Node's independent SHA-256 calculation. Running this against development source as well as built assets matters. See [Worker options](https://developer.mozilla.org/en-US/docs/Web/API/Worker/Worker) and [Vite worker handling](https://vite.dev/guide/features.html).

## Environment and verification

Fedora Linux 44, 12 logical CPUs, 15 GiB memory, Node 22.23.1, npm 10.9.8. Local headless [Playwright](https://playwright.dev/docs/browsers) 1.66.1, 1280×800 by default with tablet and 390×844 mobile coverage. Vite ran on loopback port 5191 and production preview on 4191. Use README verification commands for default ports. The WebKit binary needed ICU 74 and libjpeg.so.8 compatibility libraries locally. WEBKIT_PATH optionally selects a launcher with those libraries on its search path. Neither these host libraries nor the browser binaries ship in Verso.

| Playwright engine | Development, combined runs | Production, main run | Production, separate pace test | Public inputs in each build |
| --- | ---: | ---: | ---: | ---: |
| Chromium 161.0.8219.4 | 28 passed | 28 passed | 1 passed | 11/11 |
| Firefox 162.0.1 | 28 passed | 28 passed | 1 passed | 11/11 |
| WebKit 27.2 | 28 passed | 28 passed | 1 passed | 11/11 |

Production passed 84/84 in 2.5 minutes with three workers, then 3/3 in the additional pace suite. Development deliberately skips the three offline-only cases. Its initial run had 72 passes, three skips and three failures. The test had counted offscreen columns and could inspect a frame before the chapter existed. A 12-case rerun with corrected viewport and readiness checks included six new control cases. All passed. The local preference test waits for the asynchronous save before asserting checked state. A further nine PDF cases passed after stabilizing thumbnails. The pace test passed on all three development engines separately. Development totals count each distinct case once. No single final development run covered all cases together.

The speed test advances a synthetic clock across actual EPUB turns, checks persisted samples and reloads Statistics. It waits for initial pagination and respects Foliate's 100 ms turn lock. An earlier rapid sequence lost inputs during that lock. Fast repeated taps can still be ignored.

Strict TypeScript, ESLint, 10 Vitest tests in two files, production build and postbuild assertions passed. Workbox precached 257 entries (19,566.52 KiB). npm audit reported zero known vulnerabilities in this run. These results do not certify third-party code.

## Real documents

The optional script scripts/audit-books.sh downloads 11 public inputs into ignored .cache/books. The tests register only for present files. Check the count before comparing runs. Upstream files can change. Observe individual source licences and local copyright rules. No downloaded books are distributed.

| Source | Material exercised |
| --- | --- |
| Project Gutenberg [Alice](https://www.gutenberg.org/ebooks/11), [Pride and Prejudice](https://www.gutenberg.org/ebooks/1342) | Illustrated EPUBs including a roughly 24 MiB package |
| [Moby-Dick](https://www.gutenberg.org/ebooks/2701), [War and Peace](https://www.gutenberg.org/ebooks/2600) | Long novels, many sections and navigation into the text |
| [Calculus Made Easy](https://www.gutenberg.org/ebooks/33283) | Technical PDF, typeset equations and diagrams |
| [IDPF EPUB 3 samples](https://github.com/IDPF/epub3-samples/releases/tag/20230704) | Cole's Voyage of Life, Haruko HTML/JPEG fixed pages, The Waste Land WOFF edition with embedded fonts and notes. Tested a named contents jump within one spine item |
| [Federal Register](https://www.govinfo.gov/content/pkg/FR-2025-01-02/pdf/FR-2025-01-02.pdf) | Multiple columns, jump to page 9 |
| [Short scan](https://www.govinfo.gov/content/pkg/STATUTE-1/pdf/STATUTE-1-Pg1.pdf), [Statutes at Large](https://www.govinfo.gov/content/pkg/STATUTE-1/pdf/STATUTE-1.pdf) | Three-page scan and 828-page, 158 MB volume, jump to page 402 in the latter |

The corpus check imports, opens, waits for a nonempty position and frame or visible canvas, navigates, checks a changed footer and captures screenshots. Screenshots were sampled manually. A successful smoke check cannot certify all chapters, fixed spreads, embedded fonts, note return paths, writing directions, OCR accuracy or equation fidelity. Generated fixtures provide stronger text assertions, invalid inputs and deliberately unsafe markup.

## Reading and control findings

- The last even PDF spread could advance to its own second page. Turn bounds now keep the last pair in place. Keyboard turns also work after clicking navigation buttons. Non-scrolling PDF offset restoration now waits for mounted content and search and appearance changes preserve the offset. Variable page sizes still need broader scroll testing.
- Foliate's chapter-wide frame distorted tap zones. Clicks are translated to the visible host. Automatic columns now react to width changes, and heading styles discourage breaks immediately after titles. Tests track paragraph indices within Foliate's clipping container through a spread turn, Dark, OLED, a font size change and a resize. Reflow can change displayed percentages as the visible span changes. The test checks that the anchor paragraph remains visible. It cannot establish character-perfect pagination for every book.
- Reviewed [desktop spread](docs/screenshots/spread.png) and [mobile OLED](docs/screenshots/oled.png) captures. Repeated text belongs to the generated fixture. Desktop columns have a clear gutter and aligned baselines. The phone uses one column with inset text. Tested centre tap, return from hidden controls and actual computed reader colours. Experimental PDF reflow remains text-only with access to Original even when controls are hidden.
- Added checks for search, filters, favourites, byte-identical original download, cover replacement, collection changes, local typography after reload, focus line, bookmark renaming and contents of all four notebook exports. Highlight colour filters have readable names. Moving the notification store out of the entry module prevents route imports from re-running root initialization during hot reload.
- Optional page tilt runs after dispatching navigation and respects reduced motion. The speed estimate samples visible paginated EPUB text only on forward same-section page turns. It discards hidden-page intervals, fewer than 40 words, durations outside 12–120 seconds and estimates outside 50–650 words/min. Statistics pools up to 30 samples per book after five total samples. Tests cover synthetic thresholds and median calculations. Language segmentation, distractions and human reading accuracy remain uncalibrated.

## Integrity and isolation

- Ephemeral WebKit could reject OPFS and then reject IndexedDB Blob writes. The fallback can store bytes as ArrayBuffer on UnknownError. Covers keep MIME information. Existing Blob records remain readable. A fallback may need a full file in memory. Cleanup enumerates keys to avoid reading all book bytes.
- Concurrent tabs imported overlapping file sets with OPFS disabled and declined duplicates. Forced IndexedDB aborts at book insertion and replacement verified previous entries after refresh. Unit coverage includes migration rollback and storage preflight, with simulated quota exhaustion. Session writes and annotations check the parent inside their transaction to avoid orphan writes after another tab deletes the book. Web Locks remain important for cross-tab file serialization.
- WebKit inherited a frame-ancestors prohibition in local blob documents, preventing EPUB display. The shell uses X-Frame-Options DENY and a top-level mount guard. Frame sources remain restricted to blob URLs. Verify headers at the actual host. The Firefox console logged blocked JavaScript eval attempts. No eval exception was added to CSP.
- The build checks the source digests of both pinned Foliate renderers, requires exactly one expected sandbox call per emitted renderer, rejects allow-scripts and checks critical headers. Review changed dependencies and final output before updating hashes. Browser tests inspect the actual sandbox and sanitized frame, including active tags, event attributes, unsafe links and a remote request probe. Archive tests cover traversal, malformed bytes, signature mismatch and excessive expansion. See [SECURITY.md](SECURITY.md) for CSS, same-origin and decoder risks. Checksums cannot authenticate an archive.
- One WebKit run retained an open Contents dialog after clicking Go in the Federal Register. Asynchronous images could resize the centred dialog while a pointer was over the button. Previews now reserve their final height and fit their container. The failed run alone cannot prove that layout movement caused the missed click.
- The lifecycle suite served a byte-changed service worker locally and checked that installation waited for the active reader to close. All three engines reopened a saved PDF page offline. A persistent Chromium profile additionally recovered the original EPUB and a single OPFS file after refresh and browser exit during a deliberately incomplete second write. Four tests passed. That persistent-profile test was skipped on Firefox and WebKit. Controlled shutdown differs from power loss or a process kill.

## Performance

One serial production Chromium run of tests/metrics.spec.ts with a fresh context on loopback, no device throttling and a generated 300-page text PDF. Wall times include Playwright polling and relevant transfers. These measurements describe this workstation only.

| Measurement | Result |
| --- | ---: |
| Navigation to visible empty library | 951 ms |
| File selection to tile | 858 ms |
| Tile click to first expected text layer | 288 ms |
| 100 forward spread turns, key to expected layer | 17 ms median, 46 ms p95 |
| Reload with 1,000 metadata records to 60 mounted tiles | 919 ms |
| JS heap before import / after open | 3,981 / 5,609 KiB |
| JS heap after turns / after closing reader | 6,547 / 6,473 KiB |

The library load uses synthetic metadata sharing an original, without 1,000 distinct covers. CDP sampled the page heap after forced collection. Closing released little measured heap immediately. Loaded modules and library state remain in the page. Repeated open/close cycles with retained-object analysis are needed to distinguish caches from leaks. These figures exclude worker heaps, GPU textures and native allocations. A 100-turn run cannot substitute for an hours-long soak.

In the three-worker production matrix, file selection to first text on generated 300-page PDFs took 568–1,327 ms. For 18-page JPEG-heavy PDFs of about 25.34 MB, selection to text and nonwhite pixels took 4,337–6,303 ms. The 158 MB scanned volume took 3,965–5,283 ms to import, then 1,386–2,418 ms from opening to visible canvas and position. That last measure stops before checking full bitmap decoding. Ranges span three browsers under concurrent load. They are unsuitable for ranking engines.

## Release limits

Coverage includes import, search, actual text, navigation, selection, annotation persistence, offline reopen, collection and backup replacement flows. Testing was selective. The suite does not certify every visible control, all preference combinations, every note or reading position after a crash, or complete absence of network side channels. No physical iOS device, desktop Safari, stock Fedora Firefox profile, screen reader or native touch testing was performed. Playwright WebKit is a separate Linux test environment. Accessibility checks cover a subset of the empty library and keyboard paths.

Prioritize physical device and assistive technology checks, extended memory profiling, encrypted PDF prompts, speech voices, RTL and multilingual pagination, footnote return navigation, backup merge conflicts, sudden termination and real disk pressure. Avoid relying on browser storage as the only copy. ZIP export and fallback storage can exhaust memory. Keep originals and verified backups. No public deployment or remote push was performed.
