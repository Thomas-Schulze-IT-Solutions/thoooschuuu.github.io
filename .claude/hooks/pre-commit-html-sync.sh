#!/usr/bin/env bash
# Claude Code PreToolUse hook: blocks `git commit` while nav/footer links differ.
#
# The hook process does not always start in the checkout Claude is working in
# (observed in git worktrees), so the directory is taken from the hook input.
# Exit code 2 is the only one that blocks; Claude sees what is written to stderr.
set -uo pipefail

cwd=$(python3 -c 'import json, sys; print(json.load(sys.stdin).get("cwd") or "")' 2>/dev/null)
root=$(git -C "${cwd:-.}" rev-parse --show-toplevel 2>/dev/null) || exit 0

check="$root/scripts/check-html-sync.sh"
[ -f "$check" ] || exit 0 # commit in some other repository

bash "$check" >&2 || exit 2
