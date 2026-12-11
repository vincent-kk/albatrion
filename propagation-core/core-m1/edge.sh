#!/bin/zsh
# Usage: zsh edge.sh -- check B item 3: diff-types.mts edge mode (batches, automatic writes off, subtree resets,
# context changes, delivery per pointer), 8 seeds x 300.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-types.mts edge $seed 300 2>&1 | grep -E '^diff-types|Error|^edge|^DELIVERY' | cut -c1-330; done
