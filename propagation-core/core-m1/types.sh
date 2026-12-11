#!/bin/zsh
# Usage: zsh types.sh -- check B item 1: the mixed-type generator (diff-types.mts), presence and union, 8 seeds x 300.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for mode in ${MODES:-presence union}; do
  for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-types.mts $mode $seed 300 2>&1 | grep -E '^diff-types|Error' | cut -c1-330; done
done
