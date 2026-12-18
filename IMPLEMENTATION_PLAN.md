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
