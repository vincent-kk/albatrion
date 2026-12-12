#!/bin/zsh
# Item 4: every array verb scenario through counts.mts `source` (register-direct: the contract path), sizes 64,256,1024.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for verb in push insert0 insertMid remove0 update0 clear; do for m in 1 8; do for f in 0 1000; do
  node --import tsx --import $S/harness/register-direct.mjs $S/core-m1/scratchq1/counts.mts arr-$verb-m$m-s$f 64,256,1024 $S/scratchAH/counts/arr-$verb-m$m-s$f.json source > $S/scratchAH/counts/arr-$verb-m$m-s$f.log 2>&1 || echo "FAIL arr-$verb-m$m-s$f"
done; done; done
