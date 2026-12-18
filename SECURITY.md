# Trust boundaries

Books, file names, covers and restored archives are untrusted. The browser, installed application, static host, dependencies, browser profile and operating system are trusted. Use a dedicated HTTPS origin. Never serve user uploads beside the application. No account, telemetry, server-side processing or syncing is involved. Storage and exported archives are unencrypted. Do not share backups or leave sensitive books in a shared browser profile.

## Controls

- The loader checks signatures, extensions, entry names, declared sizes, expansion ratios, entry counts, observed sizes and ZIP checksums. It rejects encryption.xml, including some obfuscated-font books. PDFs use the PDF.js rendering and text API without the interactive viewer, embedded JavaScript, forms or XFA. Passwords are requested with a masked prompt and never persisted by Verso.
- Foliate 1.0.1 ships with allow-scripts in reader iframes. The Vite transform in vite.config.ts removes that token from both layout engines. Keep Foliate excluded from dependency prebundling. The transform fails on unexpected source changes. Frames retain same-origin access so the reader can inspect selections and apply styles. This depends on correct browser sandbox enforcement. DOMPurify removes active markup, embedded frames, forms and script attributes from XHTML and SVG. External links are suppressed. Response headers prohibit external connections, scripts and resources. Inline styles and local WASM are required by the renderers. Do not relax the response policy to address book compatibility issues.
- Text and annotations are rendered as text. Optional speech lists only browser-reported local voices. The OS controls voice implementation. Dictionary lookups use one fixed asset URL. OCR uses a local worker and local model. Requests for application assets still reach the static host during installation and updates. Opening a deep link online may expose an opaque book UUID to the host.
- SHA-256 identifies original files. Backups use a schema, reference checks and SHA-256 checksums with ZIP CRC checks. Checksums detect accidental changes. Anyone able to change an archive can recalculate its checksums. Treat exports including Markdown as untrusted text in other applications.
- Import limit is 512 MiB per original. ZIP limits include 10,000 entries, 64 MiB per EPUB entry, 512 MiB total expanded EPUB, 250x expansion above 1 MiB, 8 GiB expanded backup and 64 MiB manifest. Browser memory and quota may impose lower limits.

## Remaining risks

The sandbox is not a separate origin or a full document malware scanner. Crafted CSS can alter layout, request permitted same-origin paths or exhaust resources. Decompression limits do not cap decoded image dimensions or guarantee a CPU bound. Complex PDFs, large archives and corrupt fonts can stress browser decoders. Do not open hostile material in a profile with sensitive data. Browser extensions and other scripts on the origin can read local data. Close other tabs before restoring. A browser crash can lose recently debounced progress. Keep separate verified backups.

## Release review

Run npm audit, the production browser suite, and inspect emitted paginator and fixed-layout bundles for sandbox changes after dependency upgrades. Review host headers including worker files. Test with the network disabled after installation. An automated script and network probe is included, but it is not an independent security assessment.
