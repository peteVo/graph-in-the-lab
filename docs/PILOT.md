# Opt-in pilot field guide

**Status — preparation only.** No participants or outcomes have been recorded. Begin only after the [distribution and device checks](DISTRIBUTION.md) and [guided projects](TUTORIALS.md#guided-projects-with-real-observations) pass on the candidate. Keep the public release on hold until the observations, fixes, retests and owner decision are recorded.

## Before the session

Record the build SHA, package SHA-256, platform, input method and broad audience (student or researcher). Use a fresh, disposable library with the packaged build offline. Prepare one of the project guides separately. Have a timer and a private note sheet. Leave default telemetry off. Do not collect identities, personal files or recordings.

Read this aloud before making any observations.

> We’re trying to learn where the workbench is confusing. Taking part is voluntary. You can skip any step or stop at any time. I’d like to take anonymous notes about what you tried, how long it took, what you thought the results meant and when you needed help. Please use only the example data. Is it OK to continue?

Proceed only after an affirmative answer. If the person declines, end the session without recording observations. Avoid quotes or details that could identify someone through a small cohort.

## Give one goal at a time

For the unassisted tasks, keep the guide closed. Follow the [M33 tasks](UX-AUDIT.md#pilot-tasks). Start each timer after the prompt. Stop at success, abandonment or a request to stop. If someone asks for help, record the request and elapsed time before offering a hint. Preserve the initial outcome when a later attempt succeeds.

| Prompt | What to check privately |
| --- | --- |
| Start the app offline, make and save a network, then find a route. What does the route minimize? | A named revision was saved. The explanation distinguishes hops and path cost. |
| Compare two ways of removing nodes across different kinds of networks. What does a result mean? | The person identifies generated inputs, a replicate, the original population denominator and one uncertainty limit. |
| Close and reopen the app. Find your graph and completed comparison again. | Both records reopen. The person distinguishes draft recovery and an explicit save. |
| Export your work. What could someone else verify from the files? | The person can find the downloaded file and identify the inputs, result and a limit on reproduction. |
| Now follow one guided project. What did you learn and what remains uncertain? | Record the chosen guide. For counties, check boundary hops versus travel distance. For Iris, check overlapping ranges. For Wine, check validation versus final evaluation. |

For a research workflow also ask how to reproduce a result independently and whether rerunning identical seeds supplies new evidence. End by asking what was hardest to discover and what the person would change first.

## Notes and decision

For each task, privately record audience, task, elapsed seconds, completed unaided / completed with help / unsuccessful / skipped, help requests, error and recovery, interpretation (correct / partial / incorrect / unclear) and a short anonymized observation. Count early stops and incorrect explanations explicitly. Mark missing timings unknown. Separate unattempted tasks from attempts. Publish only aggregated findings where the group is large enough to avoid identification.

Summarize attempts, unaided and assisted successes, failures, skips, time ranges, errors and interpretations by task and audience. Give each blocker a reproducible case and affected build. Link the repair and regression test, then repeat the relevant task with consent on the new build. Retain the original failed outcome. Record **hold** or **recommend for owner review** against the [beta criteria](VERIFICATION.md#public-beta-decision). Public distribution requires a separate owner decision.
