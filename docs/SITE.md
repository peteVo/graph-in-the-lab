# Preview the project site

After [installing the source dependencies](../README.md#run-locally), run `npm run build:site` and `npm run preview:site` from the repository root. Open <http://127.0.0.1:5175/>. Stop the server with Ctrl+C. The relative asset URLs also work when hosting the contents of `dist/site` under a subdirectory.

The site uses the [same eight-node graph as the workbench](../apps/web/src/editor/example.ts). Removing Maple–Cedar leaves ten edges and two connected components. Restoring it reconnects the graph. The demonstration traverses the visible edges locally. It needs no API, login, telemetry or external assets. The two tutorials use the English interface.

## Verification

Run `npm run build` and `npm run test:e2e -- site.spec.ts experiments.spec.ts research-export.spec.ts`. The source suite serves the site and workbench separately. It checks navigation, the logo, external requests, desktop and narrow widths, automated accessibility, both edges in the bridge lesson, the twelve-run design, rerun hashes and research downloads. Packaged tests replay the workbench steps without starting the site. Browser checks do not replace observation of an unaided learner.

## Before publication

The site is unpublished. No desktop binaries or CI artifact links belong in the site build. Keep only the release status until the owner authorizes publication.

1. Complete [signed physical checks](DISTRIBUTION.md) and the [pilot decision](VERIFICATION.md#public-beta-decision). Record the selected commit and public release tag.
2. Repeat both tutorials on that exact release. Check UI labels, counts and exported results. Record the platform and any differences.
3. Link the approved release assets, signed manifest and signature. Download the linked files, verify the approved fingerprint and compare each hash with the signed manifest. Replace the pre-release status check in the browser test with assertions for the verified links.
4. Retest navigation and accessibility at the deployed path. Only the standalone site directory is suitable for the public website. Keep the workbench and its API local.
