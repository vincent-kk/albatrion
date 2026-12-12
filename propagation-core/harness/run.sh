#!/bin/zsh
# Payment 1, check C3: one whole-group run (unit project, behavior group, pr profile). Usage: zsh run.sh <label> <new|old>
# Writes out/<label>.json, out/<label>.log, out/instrument-<label>.jsonl, out/tables-<label>.md (distance against
# probe 6's hook-off baseline out6d/base.json).
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15
PKG=/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
label=$1; arm=$2
mkdir -p $S/out $S/core-m1/out6
rm -f $S/core-m1/out6/instrument-core.jsonl
cd $PKG
t0=$(date +%s)
node /Users/Vincent/Workspace/albatrion-worktrees/verify/node_modules/vitest/vitest.mjs run --config $S/harness/vitest.$arm.config.mts --configLoader runner --project unit --reporter=dot --reporter=json --outputFile.json=$S/out/$label.json src/core/engine src/__tests__ > $S/out/$label.log 2>&1
code=$?
t1=$(date +%s)
mv $S/core-m1/out6/instrument-core.jsonl $S/out/instrument-$label.jsonl
node $S/core-m1/p6/tables.mjs $S/out/instrument-$label.jsonl $S/out/$label.json $S/core-m1/out6d/base.json "$label (exit $code, wall $((t1-t0)) s)" --detail > $S/out/tables-$label.md
echo "exit $code wall $((t1-t0)) s"
grep -v '^DETAIL\|^   ' $S/out/tables-$label.md | head -40
