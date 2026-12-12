#!/bin/zsh
# Usage: zsh sel.sh -- check B item 2 (selection): diff-types.mts select mode, 8 seeds x 300.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-types.mts select $seed 300 2>&1 | grep -E '^diff-types|Error' | cut -c1-330; done
