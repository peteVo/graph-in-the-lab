# Provider-neutral orchestrator protocol

The canonical model policy is in AGENTS.md. This document describes the workflow, not provider-specific commands. Codex and Antigravity should adapt through their actual supported model-selection, delegation, terminal and git capabilities. Never invent tool calls, fake a worker, or imply that a Markdown file changes provider entitlements.

## Start/resume
1. Resolve and record the active runtime, its authorized orchestrator (Sol or Neon) and its corresponding permitted subagent (Luna or Hydrogen). Verify repository root, remote, branch, dirty files and latest CI. Read all canonical documents. Inspect current implementation rather than assuming logs are correct.
2. Select earliest unblocked milestone, break into small testable work packages and list dependencies, acceptance criteria, risk and file ownership. Prefer parallel independent tasks, bounded to 2–4 agents and available resources; do not parallelize conflicting writes.
3. For each task provide milestone ID, scope, allowed paths, interfaces, scientific invariants, acceptance tests, commands, and output format. Require subagents to report changes, tests, limitations and commit SHA (if committed). Use GPT-6 Luna subagents with the GPT-6.2 Sol orchestrator in Codex, or Hydrogen subagents with the Neon orchestrator in Antigravity. Use the native runtime pairing; cross-provider delegation is not required. Do not delegate final acceptance.
4. Orchestrator integrates, reviews implementation, runs independent verification, checks security and scientific validity, and resolves conflicts. Use a separate permitted reviewer where possible for scientific calculations or security-sensitive code.
5. Update statuses and log; commit and push. Verify remote tests on exact SHA, inspect logs, repair or explicitly block. Repeat from step 2.

## Quality and resource controls
Budget credits by batching small related tasks, avoiding redundant scans, caching dependency installs, and using deterministic tests rather than repeated agent judgments. Long ML jobs have limits, cancellation and small CPU fixtures. Do not launch uncontrolled jobs. Prefer targeted tests during development, full gates at integration. Do not skip required tests to save credits.

## Durable checkpoint
Record active milestone, branch and head SHA, dirty files, worker results, test evidence, failures, next executable action and deferred blockers. Commit safe complete work; do not push secrets, broken changes to the integration branch or partial generated artifacts. On resume fetch first; reconcile divergence without destructive commands. No promise of automatic resumption if runtime cannot schedule it.

## Stop conditions
Continue all achievable work until the roadmap is complete or no safe independent work remains, a provider/model/permission limit blocks execution, or the owner stops it. A checkpoint is not a stop condition. Missing optional external data, GPU or platform access should not block unrelated work. Report blockers precisely; distinguish verified, unverified, blocked, and deferred. No false completion.
