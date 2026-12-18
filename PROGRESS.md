# Validation ledger
- [x] Initial inspection. README only, Node 22.23.1, npm 10.9.8, Git 2.56.1. Checked Foliate upstream, PDF.js examples, MDN OPFS and CSP, Dexie and Vite PWA docs.
- [x] Foundation schema and adapters. tsc and fallback recovery test passed.
- [x] Chromium dev server smoke test passed with original generated PDF and EPUB, page and chapter navigation, script and remote image probes. npm audit clean after glob override.
- [x] Library and reader core tested with Playwright at 1280 and 390. Shortened clipped mobile search hint.
- [x] EPUB note, bookmark, typography, chapter persistence and search exercised. Speech and lookup still need checks.
- [x] Production offline reload at PDF page 235, duplicate cancellation, collections, OPFS deletion, ZIP export and replacement passed.
- [ ] Advanced views and statistics implemented. 300-page PDF smoke passed. Remaining checks below.
- [ ] Release checks
