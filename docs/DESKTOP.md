# Graph in the Lab desktop builds

Keep the extracted directory together. Choose a trusted build for your operating system and verify its SHA-256 against the separate checksum file before extracting. A matching checksum checks file integrity. These builds are unsigned.

The project's own code is licensed under Apache-2.0. See the included `LICENSE` file. Third-party terms are in `rust-notices.txt`, `web-licenses.md`, `sigma-LICENSE.txt` and the Python runtime and package directories. Dataset credits are in `backend/ml/data/README.md`.

## Install for your account

Choose one method. Extract a portable archive as described below, or use the separate setup program. Setup includes the runtime and does not need system Python, network access or administrator rights. Before running it, verify the SHA-256 against the matching checksum file. For a signed candidate first [verify the signed manifest](DISTRIBUTION.md#sign-outside-this-repository). Development artifacts are for testing from trusted builds.

On Linux use a terminal in the folder containing the verified installer. Setup needs GNU tar and gzip, plus a writable temporary directory that permits execution. Run as your regular user.

```sh
chmod +x graph-in-the-lab-linux-x64-setup.run
./graph-in-the-lab-linux-x64-setup.run
```

On Windows use PowerShell in that folder. Setup uses the system tar utility and Windows PowerShell for the Start menu shortcut.

```powershell
.\graph-in-the-lab-win32-x64-setup.exe
```

Windows needs an absolute `%LOCALAPPDATA%` path. The native window keeps its WebView2 profile in `%LOCALAPPDATA%\org.graph-in-the-lab.workbench`, separate from the installed application and [project library](PROJECT-STORAGE.md). Uninstall leaves the profile and library in place.

Select **Graph in the Lab** from the applications menu. The current program is in `~/.local/opt/graph-in-the-lab/current` or `%LOCALAPPDATA%\Programs\graph-in-the-lab\current`. You can also launch directly from there. Keep projects and personal files outside the installation area. For optional CPU builds, the filename includes `-ml` before `-setup`.

To update, save a library backup, close the app and run the new verified installer. It keeps one previous program copy. To switch back, run the same installer with the argument `rollback`. After a database upgrade, use a copy of the earlier backup as in [Update](#update). To remove both installed versions and the menu shortcut, close the app and run the installer with `uninstall`. Libraries and backups remain. The installer refuses to replace modified program files, an unrelated directory or a changed shortcut. Preserve those files and inspect the reported path before retrying. A failed operation may leave a temporary folder. Keep it until you verify the installation.

## Open the lab

On x86-64 Linux, run `./graph-in-the-lab` from the extracted directory. The native window uses GTK 3 and WebKitGTK 4.1. On x64 Windows, run `graph-in-the-lab.exe` with Microsoft Edge WebView2 Runtime installed. See [Tauri's platform requirements](https://v2.tauri.app/start/prerequisites/). Keep the console open while using the app. Closing the workbench stops its local Python service.

To use your browser instead, run `./browser.sh` on Linux or `browser.cmd` on Windows. The browser launcher prints the URL and opens the default browser. Stop it with Ctrl+C in its terminal. The desktop and browser modes both use http://127.0.0.1:17341/ and cannot run together. A port conflict stops startup. Close another running instance and try again. A system Python installation, Node.js, internet access and an account are unnecessary at runtime.

Select **New graph**, add a node, select **Save graph**, start another graph, then click the saved project to reopen it. The table supports editing without WebGL. Use **Examples** to start a lesson. Draft recovery depends on the browser profile. Save your changes before switching between browser and native modes.

The core archive supports the workbench, offline examples and graph learning baselines. Optional CPU neural training requires a separate build with the ML dependencies. See the [security and privacy guide](SECURITY.md) and [storage guide](PROJECT-STORAGE.md) before sharing data. A backup can include hidden projects and drafts.

## Update

Save your work, download a library backup and exit the old version. Verify and extract the new archive into a fresh directory. Start it and check the Projects list. Data is kept outside the application. To roll back after a database migration, run the earlier version with a copy of the pre-update backup using `GRAPH_IN_THE_LAB_DATABASE`. Do not overwrite your working database. Updates are manual.

## Build from a trusted source checkout

Use the repository's pinned development tools, Rust 1.100.1, the [native prerequisites](https://v2.tauri.app/start/prerequisites/) and a matching host architecture. Run in the repository root.

```sh
npm ci
npm run build
cargo build --manifest-path apps/desktop/Cargo.toml --release --locked
uv run --locked python -m scripts.package_desktop
```

Append `--ml` to the final command for an optional CPU training build. Packaging uses [uv managed Python](https://docs.astral.sh/uv/guides/install-python/) from [Python standalone distributions](https://github.com/astral-sh/python-build-standalone/blob/main/docs/distributions.rst), installs the hash-checked platform wheels, and copies the tracked backend sources. It creates a Linux tarball or Windows ZIP, a self-extracting installer, checksums and a build record under `dist`. Keep the included Python, wheel, dataset, web and Rust notices with the application.

## Verify a package

Only run the smoke tool on an archive you built from trusted sources. It executes the extracted binary. The Windows build uses ZIP and the Linux build uses tar with gzip. Verify the checksum from the directory containing both files.

```sh
sha256sum -c graph-in-the-lab-linux-x64.tar.gz.sha256
```

On Windows, compare the two digests in PowerShell.

```powershell
Get-FileHash .\graph-in-the-lab-win32-x64.zip -Algorithm SHA256
Get-Content .\graph-in-the-lab-win32-x64.zip.sha256
```

From the source root, install the pinned Chromium browser with `npm exec -- playwright install chromium`. On Linux with a display, run `python -m scripts.smoke_desktop dist/graph-in-the-lab-linux-x64.tar.gz`. On Windows use `python -m scripts.smoke_desktop dist/graph-in-the-lab-win32-x64.zip`. On headless Linux prefix the command with `xvfb-run -a`. The test extracts to a path containing a space, opens the native window, creates a node, saves and reopens its project and applies a layout. It then opens the packaged web service on a temporary port, runs Chromium workflows and verifies that the listener closes. The ML variant adds both CPU training workflows. Append `--full` to run the entire browser suite as in CI. All test databases are temporary.

To test setup from the source checkout, run `python -m scripts.smoke_install dist/graph-in-the-lab-linux-x64-setup.run` or `python -m scripts.smoke_install dist/graph-in-the-lab-win32-x64-setup.exe`. Use a free loopback port 17341. The script redirects installation paths into a disposable profile and verifies the installer checksum. By default it reinstalls the same version. Append `--prior PATH` for a distinct, verified older installer of the same platform. This runs both programs. Verify their origins first.

The test saves a directed graph through the installed API and reopens it after restarting. After the update, it edits a node label, restarts again and checks both revisions, including the edge direction. It restores separate copies of the original backup before and after rollback. Each copy must open at revision 1. Uninstall must leave the edited library and original backup intact. The native window runs a separate launch and save test.

The Portable builds workflow creates separate CI artifacts for Ubuntu and Windows on master, pull requests and version tags. Its manual dispatch option enables ML packaging. Artifacts expire after 14 days. The workflow does not sign, publish a release or install system components on your computer.
