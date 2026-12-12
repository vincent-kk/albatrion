#!/bin/zsh
# Calls per operation for the six scenarios at 64, 256 and 1,024 fields on the contract path (counts.mts's `source`
# variant, deterministic, a few seconds each), then the comparison with the counts before arrays: exits 1 when a
# scenario's calls grow with the form where they did not before. Usage: zsh counts.sh <label>
H=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15
L=$1
zsh $H/harness/ownCopy.sh $H || exit 1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for sc in commit leaf-write object-write context-change subtree-reset load-defaults; do
  node --import tsx --import $H/harness/register-direct.mjs $H/core-m1/scratchq1/counts.mts $sc 64,256,1024 $H/out/$L-counts-$sc.json source > $H/out/$L-counts-$sc.log 2>&1
done
python3 /Users/Vincent/Workspace/albatrion/.seiri/tasks/step-engine-rebuild/scripts/counts_diff.py $H $L
