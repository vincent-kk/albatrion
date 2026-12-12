#!/bin/zsh
# diff-arr6c over 8 seeds against the reference interpreter, then cmp with the reference log (unit RP check).
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
t0=$(date +%s)
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-arr6c.mts $seed 300 reference $S/engine.ts 2>&1 | grep -E '^diff-arr|Error' | cut -c1-400; done > /Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/scratchRP/arr6c-$1.log
t1=$(date +%s)
cmp /Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/scratchRP/arr6c-$1.log $S/out-m1/mm-diff-arr6c.log && echo "arr6c identical wall $((t1-t0)) s"
