#!/bin/zsh
# Unit RP item 1: call counts per array verb on the contract path (counts.mts `source`), n 64/256/1024, m 1 and 8, sibling 0/1000.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for verb in $@; do for m in 1 8; do for f in 0 1000; do
  node --import tsx --import $S/harness/register-direct.mjs $S/core-m1/scratchq1/counts.mts arr-$verb-m$m-s$f 64,256,1024 $S/scratchRP/counts/arr-$verb-m$m-s$f.json source > $S/scratchRP/counts/arr-$verb-m$m-s$f.log 2>&1 || echo "FAIL arr-$verb-m$m-s$f"
done; done; done
