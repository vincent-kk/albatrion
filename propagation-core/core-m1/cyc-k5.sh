#!/bin/zsh
# Usage: zsh cyc-k5.sh -- the cycle differential per seed for engine.ts and scratch/engine-no-k5.ts, every state (i) and settled states (ii).
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for e in engine.ts scratch/engine-no-k5.ts; do
  for seed in 1 2 3 4 5 6 7 8; do echo -n "$e "; node --import tsx $S/diff-cyc.mts $seed 300 $S/$e 2>&1 | grep -E '^diff-cyc|Error' | cut -c1-120; done
done
