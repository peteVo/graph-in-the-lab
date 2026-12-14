# Shared agent instructions

Applies to every coding agent, regardless of provider, UI, CLI or OS. Read GOAL.md, PLANS.md, ORCHESTRATOR.md, docs/ARCHITECTURE.md, docs/SCIENCE.md, docs/VERIFICATION.md and docs/DEVELOPMENT-LOG.md before work. These are canonical; tool-specific instructions are thin adapters.

## Model policy (owner-specified)
- Codex/GPT runtime: orchestrator GPT-6.2 Sol; subagents GPT-6 Luna only.
- Antigravity runtime: orchestrator Neon; subagents Hydrogen only.
- These are distinct permitted model choices, not aliases for the same model. Use the native pairing for the active runtime. Across the two runtimes, the only permitted orchestrators are Sol or Neon and the only permitted subagents are Luna or Hydrogen. No cross-provider delegation is required; Neon should spawn Hydrogen, not Luna.
- Resolve model labels against actual runtime metadata before assigning. Do not silently substitute other models or claim model availability without evidence.
- If the required native orchestrator is unavailable, stop model-dependent execution and request an explicit owner-approved exception. If permitted subagent spawning is unavailable, the authorized orchestrator may work directly and record the limitation. Do not repeatedly try unavailable models.
- Runtime configuration and credentials remain outside version control.

## Execution rules
- Pick earliest unblocked incomplete milestone; follow prerequisites. Inspect existing files, git status, branches and CI before touching code. Do not undo unrelated owner changes.
- Implement end-to-end usable slices, not placeholder pages. Prefer simple, maintainable solutions; pin dependencies; avoid unneeded services and frameworks.
- Use isolated task branches/worktrees or disjoint owned paths for parallel work. One integration owner. No concurrent edits of shared manifests, schemas or planning files.
- Tests are implementation work, not a human follow-up. Run targeted tests, full relevant regression, lint/type checks and build; verify real user flows with browser automation and screenshots where meaningful.
- Scientific correctness, reproducibility, security, accessibility and privacy are release requirements. Never fabricate results or test outcomes.
- Store no tokens, personal datasets, credentials, or massive generated assets in git. Do not download or redistribute restricted data without checking terms.
- Commit completed validated increments with descriptive messages and push to the remote. Check remote CI for the pushed SHA; fix failures before declaring complete. Never force-push or overwrite another worker's changes. Use PRs when branch protection requires; merge only if authorized and checks pass.
- Continue immediately to the next unblocked milestone. Do not stop at an arbitrary milestone or ask the owner to perform routine testing. Document genuine blockers, work around them by advancing independent tasks, and resume from persisted state after runtime limits.
- Before a checkpoint, update PLANS.md status and DEVELOPMENT-LOG with exact tests, commands, results, remote SHA, remaining risks and next task. A task is complete only with evidence. Do not mark planned features complete.
