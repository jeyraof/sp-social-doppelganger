# AGENTS.md

Project operating guidelines for human/AI contributors.

**Tradeoff:** bias toward correctness and clean diffs over raw speed.

## 1. Think Before Coding

**Do not assume. Surface ambiguity early.**

Before implementing:
- State assumptions explicitly.
- If multiple interpretations exist, list them.
- Prefer a simpler approach when it meets the requirement.
- Ask only when uncertainty changes architecture, data correctness, or security.

## 2. Simplicity First

**Implement the minimum that solves the request.**

- No speculative features.
- No abstractions for one-time use.
- No configurability that was not requested.
- No defensive code for impossible states.
- If 200 lines can be 50 lines, rewrite.

## 3. Surgical Changes

**Touch only required lines.**

When editing:
- Do not refactor unrelated code.
- Match existing style and patterns.
- Do not "cleanup" neighbors unless your change created the issue.
- Remove only the dead code introduced by your own change.

Rule of thumb: every changed line must map to the requested outcome.

## 4. Goal-Driven Execution

**Define success as verifiable checks.**

Examples:
- "Fix bug" -> reproduce with test, then make test pass.
- "Refactor" -> behavior unchanged, tests pass before/after.
- "Add validation" -> failing invalid-input tests become passing.

For multi-step work, use:

```text
1. [Step] -> verify: [check]
2. [Step] -> verify: [check]
3. [Step] -> verify: [check]
```

## 5. Worktree-First Parallel Workflow

Use `git worktree` as the default for parallel tasks.

### Core policy

- One task = one branch = one worktree.
- Do not run parallel feature work in the same worktree.
- Keep `main` worktree clean and integration-focused.
- Complete work on the feature branch first, then open a PR.
- Do not push direct commits to `main` for feature work.

### Naming conventions

- Branch default: `feature/<short-description>`.
- If a GitHub Issue number is provided: `feature/<issue-number>-<short-description>`.
- Use kebab-case for `<short-description>`.
- Worktree path: `.worktrees/<branch-slug>` (inside repo root).

### GitHub operations

- Use `gh` for GitHub operations (issues, PRs, comments, checks).
- Do not use direct GitHub REST calls when `gh` is available.
- Issue intake command:

```bash
gh issue view <issue-number> --json number,title,body,url
```

### Start a parallel task

```bash
git fetch origin
mkdir -p ".worktrees"
git worktree add ".worktrees/feature-<slug>" -b "feature/<slug>" origin/main
git worktree list
```

Issue-based example:

```bash
git fetch origin
mkdir -p ".worktrees"
git worktree add ".worktrees/feature-123-proxy-fallback" -b "feature/123-proxy-fallback" origin/main
git worktree list
```

### While working

- Run commands inside the assigned worktree only.
- Keep scope isolated to that branch.
- Commit in small, reviewable chunks.
- If parallel branches touch the same files, note expected merge conflicts early.

### Sync and integrate

- Rebase/merge latest `origin/main` into each task branch before PR.
- Resolve conflicts inside the task worktree, not in `main`.
- Run required checks before PR (`typecheck`, `build`, tests as relevant).
- Push branch and open PR with `gh`.

```bash
git push -u origin feature/<slug>
gh pr create --base main --head feature/<slug>
```

### Cleanup after merge

Cleanup request examples:
- "`feature/123-proxy-fallback` PR merged. Clean up this worktree."
- "Clean up merged feature worktrees only (keep open/draft PR branches)."

Delete only when all checks pass:
- PR is merged.
- Worktree has no uncommitted changes.
- Branch is already contained in `origin/main`.

```bash
gh pr list --head "feature/<slug>" --state merged --json number,title,url
git -C ".worktrees/<branch-slug>" status --porcelain
git fetch origin
git merge-base --is-ancestor "feature/<slug>" "origin/main"
git worktree remove ".worktrees/<branch-slug>"
git branch -d "feature/<slug>"
git worktree prune
```

### Safety notes

- Never commit secrets (`.env`, credentials, tokens).
- Keep runtime state local and gitignored.
- Avoid destructive git commands unless explicitly requested.

## 6. Done Criteria

The workflow is healthy when:
- Diffs are small and purpose-driven.
- Parallel tasks do not block each other.
- Merge conflicts are predictable and resolved in branch worktrees.
- Verification steps are run before integration.
