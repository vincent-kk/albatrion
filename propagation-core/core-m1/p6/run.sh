#!/bin/zsh
# Probe 6b: one test run. Usage: zsh p6/run.sh <label> <core|base> [paths relative to the package...]
# Default paths: the behavior group of the unit project (src/core/engine src/__tests__), pr profile (p6/makeConfig.mts).
# Writes out6d/<label>.json (Vitest JSON), out6d/<label>.log, out6d/instrument-<label>.jsonl, out6d/tables-<label>.md.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
PKG=/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
label=$1; arm=$2; shift 2
paths=("$@"); (( ${#paths} == 0 )) && paths=(src/core/engine src/__tests__)
mkdir -p $S/out6d
rm -f $S/out6/instrument-$arm.jsonl
cd $PKG
t0=$(date +%s)
node /Users/Vincent/Workspace/albatrion-worktrees/verify/node_modules/vitest/vitest.mjs run --config $S/p6/vitest.$arm.config.mts --configLoader runner --project unit --reporter=dot --reporter=json --outputFile.json=$S/out6d/$label.json $paths > $S/out6d/$label.log 2>&1
code=$?
t1=$(date +%s)
mv $S/out6/instrument-$arm.jsonl $S/out6d/instrument-$label.jsonl
base=$S/out6d/base.json
[[ $arm == base ]] && base=
node $S/p6/tables.mjs $S/out6d/instrument-$label.jsonl $S/out6d/$label.json $base "$label (exit $code, wall $((t1-t0)) s)" --detail > $S/out6d/tables-$label.md
echo "exit $code wall $((t1-t0)) s"
grep -v '^DETAIL\|^   ' $S/out6d/tables-$label.md
