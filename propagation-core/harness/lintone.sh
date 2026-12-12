#!/bin/zsh
# XP: eslint (harness/lint.sh's rule set) on one copy file read through stdin under its repository path. Usage: zsh lintone.sh <copy root> <file>
V=/Users/Vincent/Workspace/albatrion-worktrees/verify
node $V/node_modules/eslint/bin/eslint.js --config eslint.config.js --rule 'import/no-unresolved: off' --format unix --stdin --stdin-filename src/core/engine/${2#$1/} < $2
