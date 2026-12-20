# Troubleshooting

## The workbench does not open

- **Portable app.** Extract the whole directory before starting it. Run the launcher from a terminal to see errors. Close any other workbench instance using port 17341. If the native window cannot start, confirm WebKitGTK 4.1 on Linux or Edge WebView2 Runtime on Windows. The [browser launcher](DESKTOP.md) uses the same local API.
- **Source checkout.** Run `npm run check:env` from the repository root. Match the reported versions, then run `uv sync --locked` and `npm ci`. Start `npm run dev:api` and `npm run dev` in separate terminals. Open <http://127.0.0.1:8000/api/health> to check the API and <http://127.0.0.1:5173/> to use the app.
- **Local requests only.** Open the exact loopback URL printed at startup. Avoid mixing localhost and 127.0.0.1 across requests. Keep the browser and API on the same origin through the supplied proxy or packaged service. See [local access rules](SECURITY.md).

## Data or edits appear missing

- **Missing draft.** Reopen the same profile, host and port. A native window and a browser can have separate draft identities. Check **Projects** for the last saved revision. Save before changing modes or clearing site storage.
- **Conflicting revision.** Preserve your copy through **Project → Save as new graph** before reopening the other revision. Review the [draft and backup instructions](PROJECT-STORAGE.md).
- **Library cannot open.** Stop all instances. Preserve the affected files and try a copy of a known-good backup with `GRAPH_IN_THE_LAB_DATABASE` set to its absolute path. Check available disk space and write permissions before restarting.
- **Import rejected.** Check the format, encoding, duplicate policy and missing endpoints in **Preview import**. Use **Graph files** for a graph and **Import and backup** for a saved project. Extract research exports separately. See [format limits](GRAPH-FILES.md).

## Results look unexpected

- **First figure takes a while.** Matplotlib builds its font cache on first use. Wait for **Preparing…** to finish before starting another export. The CSV and JSON options contain the results without rendering a figure.
- **Blank or slow canvas.** Use **Data table** if WebGL is unavailable. Try **Fit graph**, inspect filters and zoom for labels. Cancel expensive layouts and review [measured limits](PERFORMANCE.md).
- **Different paths.** Check distance units, directed edges, the scope of filters and the distinction between hops and edge weights. See [analytics conventions](GRAPH-ANALYTICS.md).
- **Interrupted run.** Reopen the saved run and allow the worker lease to expire. A changed engine or input digest can prevent recovery. Keep the existing frames and record a new run separately. See [simulation recovery](SIMULATION-ENGINE.md).
- **Live biology unavailable.** Clear **Use live source** and select **Preview example**. Check [provider requirements](BIOLOGY-SOURCES.md) before retrying. Keep credentials outside projects.
- **No training controls.** Use the ML archive or start the [optional CPU API](GRAPH-LEARNING.md#optional-cpu-checks). Baselines and embeddings work in the core build.
- **Reproduction mismatch.** Match the exported Python and NetworkX versions, verify the input files, and run all notebook cells in order in a fresh kernel. Record the first mismatching endpoint. See [verification scope](RESEARCH-EXPORT.md#verification-scope).
