# Graph in the Lab · beta candidate notes

**Hold for verification.** The proposed public version is `v0.2.0-beta.1`. The current development builds retain their development version. Identify a build by the full commit in its platform JSON file and by its SHA-256. A public release requires the owner's decision after testing and the pilot.

## Changes to try

- Start from the first graph guide. Connect nodes in the order you select them and reopen projects from the collapsible list on narrow screens.
- Compare network experiments with the guidance on sampling and uncertainty. Run the independent examples and reproduce downloaded scripts and notebooks.
- Test the updated layout and Undo behavior. Large graphs may still pause for several seconds, especially with software rendering.
- Use per-user setup or extract the portable package. The core build supports offline teaching projects and learning baselines. Only a build labeled `-ml` includes the optional CPU training dependencies.

## Installation and recovery

Use a verified x64 build for Linux with GTK 3 and WebKitGTK 4.1, or Windows with WebView2 Runtime. Verify the signed checksum manifest with the independently confirmed release fingerprint and check your file against it before running setup. Internal test artifacts may be unsigned. Keep them out of public distribution.

Save a library backup and exit before installing an update. Run setup with `rollback` to return to the last installed copy. If the schema changed, open a copy of the pre-update backup using `GRAPH_IN_THE_LAB_DATABASE`. Do not replace the live database. Running setup with `uninstall` preserves project libraries. See the included desktop and storage guides.

The application runs locally. Live source queries are opt-in. Backups can include drafts and hidden projects. Review exports before sharing. Project code uses Apache-2.0. Third-party software and datasets retain their own terms.
