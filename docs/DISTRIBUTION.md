# Candidate verification and signing

**Release status is hold.** The owner selected Apache-2.0 for the project's own code. The unfiltered dependency audit, approved external signing identity, signed physical-device checks and pilot remain open. No workflow publishes a release or accesses signing credentials.

## Verified rehearsal on 2026-12-24

The [verification run](https://github.com/peteVo/graph-in-the-lab/actions/runs/51659135406) used commit `51db33a9e75f91b70444553e925fa1f1da80cf83`, [core run 51180208366](https://github.com/peteVo/graph-in-the-lab/actions/runs/51180208366) and [CPU run 51180208849](https://github.com/peteVo/graph-in-the-lab/actions/runs/51180208849). The runner and the local staging directory matched all 22 files. Both produced the same SHA-256 digest of the unsigned `SHA256SUMS`, `d299f92bd352dbea7b407b59aba832041ead0a707b6f3906ab0fe6afd14fcc83`. The original build runs retain their own artifacts for 14 days. Any rebuild requires a fresh check and its own manifest.

Both Linux installers from this set passed offline checks on Omarchy, including launching from their installed desktop entries and upgrading from the earlier local builds. Both Windows variants passed on hosted Windows Server 2025. Verification of signatures and testing on a physical Windows PC remain outstanding. See the [device record](DEVELOPMENT-LOG.md#2026-12-24--unsigned-distribution-rehearsal).

## Assemble the candidate

Use the trusted, reviewed checkout for the candidate commit. Check the [release notes](RELEASE-NOTES.md) and [beta criteria](VERIFICATION.md#public-beta-decision). Obtain successful **Portable builds** jobs for Ubuntu 24.04 and Windows Server 2025 on the same SHA. Also dispatch with `include_ml=true` to test the CPU builds. Inspect the installer, package and browser job results. Keep each run's downloads in its own directory.

```sh
gh run download "$CORE_RUN_ID" --pattern 'graph-in-the-lab-*' --dir dist/incoming/core
gh run download "$ML_RUN_ID" --pattern 'graph-in-the-lab-*' --dir dist/incoming/ml
python -m scripts.prepare_release dist/incoming dist/candidate "$(git rev-parse HEAD)" --ml
```

Staging checks both platforms, commit labels, the clean-build flag and each archive and installer against its JSON record and checksum file. It requires a fresh destination. The staged set includes the project license, release notes, build records, setup programs, portable packages and checksums. The optional flag requires all four packages. Independently confirm each run's source and SHA with GitHub. A JSON label alone cannot establish provenance.

### Verify the set on a hosted runner

For a dry run without downloading large archives locally, use the two successful run IDs from the same commit on master.

```sh
gh workflow run verify-candidate.yml --ref master -f core_run="$CORE_RUN_ID" -f ml_run="$ML_RUN_ID"
```

The read-only workflow checks the source CI result, both build origins, commit ancestry and matching release notes and license. It stages the 22 files on a disposable runner and prints the digest of the unsigned manifest. It never launches the downloaded applications or uploads the staged files. Compare this digest with `sha256sum SHA256SUMS` when assembling the same files on the signing machine. Keep the original artifacts before the 14-day retention period ends.

## Check the contents

- The packaging step gathers Rust license texts, crate versions and source links. [Additional notices](../apps/desktop/notices/README.md) identify missing license files in published crate packages. Review new dependencies and licenses on each lockfile change. Review the WebView2 loader and bundled third-party code separately from the Rust wrapper.
- Inspect `web-licenses.md`, `sigma-LICENSE.txt` and the Python runtime and wheel notices, including NumPy, SciPy and the optional CPU libraries. The automated extraction check confirms file presence and checks the project license against the checkout. It cannot determine whether every distribution obligation has been met.
- Keep the [UCI credits](../backend/ml/data/README.md) and [Vermont source notes](projects/vermont.md) with the build. Inspect the staged set for unintended files before signing.

## Sign outside this repository

Run `uv audit --locked` without exceptions before signing. Resolve the [Pillow advisory](SECURITY.md#pillow-imagemath-advisory) and repeat the package checks on the updated lockfile.

Use an owner-approved release identity on a separate signing machine. Obtain the expected complete fingerprint through an independent, trusted channel. The signer reviews and verifies the staged hashes before signing the complete manifest. These examples use GnuPG with `--assert-signer` support and an already verified public key. See the [GnuPG signing and verification commands](https://www.gnupg.org/documentation/manuals/gnupg/Operational-GPG-Commands.html).

```sh
cd dist/candidate
sha256sum --check SHA256SUMS
gpg --local-user "$SIGNING_FINGERPRINT" --armor --detach-sign SHA256SUMS
gpg --no-auto-key-retrieve --assert-signer "$SIGNING_FINGERPRINT" --verify SHA256SUMS.asc SHA256SUMS
```

Attach the signed manifest and its detached signature with the complete staged set only after the owner authorizes publication. The signature covers every installer and archive through the manifest. This does not provide Windows Authenticode or remove SmartScreen warnings. Do not append a signature to the setup program's binary footer. Rebuilding or changing any file requires a new manifest, signature and verification. Keep secret keys, tokens and credentials outside the checkout.

On each physical test machine, verify the manifest first. Stop for a failed signature, unknown identity or differing digest. Check all entries with `sha256sum --check SHA256SUMS` on Linux. For Windows use PowerShell in a folder containing all the verified manifest's files.

```powershell
gpg --no-auto-key-retrieve --assert-signer $env:SIGNING_FINGERPRINT --verify SHA256SUMS.asc SHA256SUMS
if ($LASTEXITCODE -ne 0) { throw 'Signature verification failed' }
foreach ($line in Get-Content .\SHA256SUMS) {
    if ($line -notmatch '^([0-9a-f]{64})  ([a-z0-9][a-z0-9._-]*)$') { throw 'Invalid checksum entry' }
    $name = $Matches[2]
    $expected = $Matches[1]
    if ((Get-FileHash -LiteralPath $name -Algorithm SHA256 -ErrorAction Stop).Hash -ne $expected) {
        throw "Checksum mismatch for $name"
    }
}
```

## Physical device record

Use a disposable local account or isolated profile and a synthetic library. Record the OS, hardware, runtime, commit, asset name and digest, signer fingerprint, results, errors and recovery steps. Keep paths and personal details private.

1. With no existing install, verify the signature and checksums and disconnect external networking. Run [setup](DESKTOP.md#install-for-your-account). Check the menu entry and launch the app.
2. Save a small directed graph, exit, reopen and check node labels, edge direction and revision. Download a library backup and exit.
3. Install the next verified revision. Check the original project and a new edit. Reopen a copy of the pre-update backup separately via [the storage guide](PROJECT-STORAGE.md#restore-a-library-backup).
4. Exit, roll back and use another copy of that backup with the previous version. Check the original revision. Exit and uninstall. Verify removal of the launcher and installed application, and preservation of the live library and backup.
5. Repeat for affected variants. Keep signature, operating-system trust warnings and physical-device checks separate from CI evidence. Refer to the exact tested candidate during the opt-in pilot. A rebuild requires retesting.
