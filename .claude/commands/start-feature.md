---
description: Create a correctly named feature branch from the latest main.
argument-hint: "[issue-number] [short-description]"
disable-model-invocation: true
---

# Start a new feature branch

Ensures a clean starting point from the latest main and creates a correctly named feature branch.

## Steps

### 1. Confirm clean state

```bash
git status
```

If there are uncommitted changes, stop and ask the user how to handle them before continuing.

### 2. Fetch the latest main

```bash
git fetch origin main
```

Do not check out `main`: in a git worktree that fails when `main` is already checked out elsewhere. The branch is created directly from `origin/main` in step 5.

### 3. Gather branch info

Take these from the arguments if given, otherwise ask the user:
1. **Is this work related to a GitHub Issue?** If yes, what is the issue number?
2. **Short branch description** — lowercase, hyphen-separated (e.g., `add-contact-form-labels`)

### 4. Construct the branch name

- With issue: `feature/123-short-description`
- Without issue: `feature/short-description`

Show the constructed name.

### 5. Create and switch to the branch

```bash
git switch --no-track -c feature/[name] origin/main
```

### 6. Confirm

Tell the user the branch is ready and development can begin.

If the branch is linked to a GitHub issue, suggest the next step:

> Branch is ready. Run `/implement-issue <number>` to plan and implement the issue.
