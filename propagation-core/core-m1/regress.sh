#!/bin/zsh
# Usage: zsh regress.sh  -- check A differentials against the reference: B (values.mts generator), C (presence),
# D (union), 8 seeds x 300 operations each. Output: out/regress.log
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/values.mts none $seed 300 2>&1 | grep -E '^differential|DISAGREE|Error'; done
for mode in presence union; do
  for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/scratch/diff-ref.mts $mode $seed 300 2>&1 | grep -E '^diff2|Error'; done
done
