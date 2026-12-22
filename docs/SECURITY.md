# Security, privacy and accessibility

## What the workbench protects

This is a single-user application for a trusted computer. Projects, drafts, simulation results, optional model reports, downloaded files and live provider queries can contain private information. Treat web pages from other sites, graph files and project bundles as untrusted. Keep the operating system account, browser extensions, installed packages and local processes trusted. The workbench provides neither user authentication nor database encryption. Do not expose it through a network listener, tunnel or public reverse proxy.

The servers bind to IPv4 loopback. The API checks the peer and Host, requires matching Origin and Referer when supplied and rejects cross-site and same-site cross-origin Fetch Metadata. The web proxy preserves the original Host. This follows the [OWASP guidance on Fetch Metadata and origin validation](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html). There is no cross-origin API permission. The web page disallows framing and restricts scripts and connections to the workbench origin. In development Vite's inline refresh script uses a server-generated nonce. API replies carry no-store and nosniff headers.

The API deliberately supports local scripts without browser headers. Another local process can call it or read files under the same user account. The origin policy and loopback address cannot distinguish such a process from your own script. Stop the service when finished. Avoid sensitive data on shared machines and use an encrypted disk where appropriate.

## Control stored data

- **Project → Export saved project** includes all revisions, descriptions and named views. Check earlier revisions for identifying information before sharing. A checksum detects accidental changes but does not authenticate the author.
- **Project → Hide project** removes a saved graph from the list after confirmation. It leaves copies in SQLite, including history, for reproducibility. **Download library backup** includes hidden records, drafts and simulation data. Keep it private.
- **New graph** lets you discard unsaved work. The server clears the active draft on autosave. Browser site storage holds the draft ID and theme preference. Clearing that storage alone can leave a draft in the library.
- To start with a separate library, stop the API and select another database path as described in [storage and recovery](PROJECT-STORAGE.md). To remove a library permanently, first verify its exact location and close all readers and writers. Delete only that library file and its matching SQLite side files (`-wal`, `-shm`, `-journal` if present). Clear site data, backups and exports separately. Filesystem snapshots or cloud backups may retain earlier copies. This is not a secure wipe.
- Examples and training run offline. Only an explicit live [biology lookup](BIOLOGY-SOURCES.md) sends the selected query to a provider. The API keeps at most 32 live responses in memory for up to 15 minutes of reuse. Restarting clears the cache. Saved results retain provenance. Keep optional provider credentials in the environment.

## Files and execution

Only import the documented [graph formats](GRAPH-FILES.md) or JSON project bundles. The HTTP default limit is 32 MiB with tighter per-operation caps. The graph reader limits each input to 16 MiB and combined inputs to 20 MiB. It rejects XML DTD and entity declarations. ZIP files are export-only. No upload is unpacked, loaded as a pickle or executed as a notebook. Use only a trusted local SQLite backup for recovery. Never select an unknown database as your library.

CSV node exports prefix formula-like labels with an apostrophe and record that transformation in `gitl_label_escaped`. Importing both files with the default mapping restores those labels. Use JSON for lossless sharing. Treat unfamiliar spreadsheets as untrusted and import external text as text. Inspect scripts and notebooks before running them. The repository's export smoke test executes files it creates from controlled fixtures.

## Pillow ImageMath advisory

On 2026-12-22, [GHSA-rr9w-vmjp-9cg9](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9) affected Pillow 13.0.0, installed through Matplotlib. The advisory covers integer arithmetic on image pixels. The workbench accepts graph data and draws figures from numeric results. It has no image upload or ImageMath operation. The research export tests exercise both experiment types with the Python wrapper and native extension unavailable.

The desktop build omits both modules from its private runtime and the archive check verifies their absence. Source installs still contain them. While the advisory lists no fix, source CI uses `uv audit --locked --ignore-until-fixed GHSA-rr9w-vmjp-9cg9`. This exception expires when the audit service lists a fix. Reassess before adding image processing. Upgrade the locked dependency, remove the exception and repeat package checks before signing.

## Checks and limitations

Run `npm audit`, `uv audit --locked` and `python -m scripts.check_secrets` from the repository root. Auditing sends package metadata to advisory services. The pattern check looks for common token and private key formats in tracked files without printing matching text. Neither check guarantees that all private content or vulnerabilities will be found. Review staged changes manually as well.

Use **Data table** for keyboard access to graph items, including when WebGL is unavailable. Use Tab to move between controls, Enter to activate buttons, arrow keys to pan the focused canvas, plus and minus to zoom and zero to fit. Animation controls respect reduced motion for canvas zoom. The automated accessibility test scans the canvas and table views using axe-core with WCAG A and AA tags through 2.2. These checks cover a subset of accessibility requirements. Screen reader usability, all assistive devices and formal conformance remain unverified.
