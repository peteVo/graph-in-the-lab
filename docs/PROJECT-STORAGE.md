# Project storage and recovery

The loopback API stores projects, immutable graph revisions, descriptions, saved views and autosaved drafts in SQLite. On Linux the default is `$XDG_DATA_HOME/graph-in-the-lab/projects.sqlite3`, falling back to `~/.local/share/graph-in-the-lab/projects.sqlite3`. On Windows it is `%LOCALAPPDATA%\graph-in-the-lab\projects.sqlite3`. Set `GRAPH_IN_THE_LAB_DATABASE` to an absolute database path before starting the API to use another library.

## Save and recover edits

**Save graph** creates a revision. The **Draft autosaved** message confirms SQLite has accepted the current edits. Reopening the workbench with the same browser profile and origin restores the draft. The browser stores a workspace ID and the API stores the graph. Use the same browser profile and the same host and port to recover an existing draft. Clearing browser site data removes the workspace ID.

The API rejects saves based on an outdated revision. An autosaved draft records its base revision. If another workspace updates the saved graph, use **Save as new graph** from **Project** to keep the divergent edits as their own project. Tabs on the same origin share a draft ID, and the API checks draft versions to prevent one tab from overwriting a newer draft from another.

## Move one project

In **Project**, select **Export saved project** to download a `.graphproject.json` bundle. It contains the project description, the complete sequence of saved graph revisions and the named views. Each graph snapshot includes a SHA-256 digest calculated from its canonical representation. The importer validates the schema, revision sequence and digests before writing anything. Importing creates a new project ID with its own history.

## Restore a library backup

**Download library backup** creates a consistent SQLite snapshot of the full library, including autosaved drafts, simulation runs, graph snapshots and playback frames. Individual project bundles omit simulations. Store the file somewhere private if your projects contain sensitive graph data.

Only restore backups you trust. To open a backup, stop the API, make a copy of the downloaded file and set `GRAPH_IN_THE_LAB_DATABASE` to the copy's absolute path. Start the API and check the Projects list. This preserves the previous library and the backup file. To reopen the previous library, stop the API and restore its previous database setting.

While the local service is running, it keeps one SQLite connection open so the write-ahead log can be reused between job updates. Writes still use individual transactions. Always download a library backup for a live snapshot. Copying just the main database during a session can miss recently committed data.

SQLite applies schema migrations in a transaction. If a database fails the startup integrity check, the API reports the affected file and stops. Start with a known-good backup copy to recover access to the library.

## Node classification

Database migration 5 adds one shared slot for the latest completed [node classification](NODE-CLASSIFICATION.md), [link prediction or graph classification](LINKS-AND-GRAPHS.md) report. The API replaces it in a transaction after the classifier exits successfully. It verifies the SHA-256 digest and validates the JSON on reload. The full database backup includes this slot. Saving a prediction graph separately preserves its attributes in the normal graph revision history.
