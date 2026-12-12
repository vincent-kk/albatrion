#!/bin/zsh
# Payment 2, unit AH item 3: the twelve array test files of arrays-inventory.md section 7 in one vitest call per arm (unit and render projects)
# (new: harness/vitest.new.config.mts, router on; base: hook off). Usage: zsh runarrtests.sh <new|base>
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15
PKG=/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
arm=$1
cd $PKG
rm -f $S/core-m1/out6/instrument-core.jsonl $S/core-m1/out6/instrument-base.jsonl
t0=$(date +%s)
node /Users/Vincent/Workspace/albatrion-worktrees/verify/node_modules/vitest/vitest.mjs run --config $S/harness/vitest.$arm.config.mts --configLoader runner --project unit --project render --reporter=dot --reporter=json --outputFile.json=$S/scratchAH/tests-$arm.json \
  src/__tests__/e2e/array.test.tsx src/__tests__/e2e/array-identity.test.tsx src/core/engine/write/__tests__/dispatch.array-entry.test.ts src/core/engine/write/__tests__/dispatch.push-length.test.ts src/core/engine/__tests__/retainedArrayGeneration.test.ts src/core/surface/__tests__/surface.retained-array-rearrangement.test.ts src/core/surface/__tests__/surface.retained-array-keys.test.ts src/core/surface/__tests__/surface.clearing-array-keep.test.ts src/core/surface/__tests__/surface.clearing-array-zero-survivors.test.ts src/__tests__/e2e/item-record-lifetime.render.test.tsx src/core/engine/__tests__/itemless-declarations.operations.test.ts src/__tests__/e2e/array-projection.test.tsx src/__tests__/e2e/inputScreenInvariant.emptyItems.test.tsx > $S/scratchAH/tests-$arm.log 2>&1
code=$?
t1=$(date +%s)
[ -f $S/core-m1/out6/instrument-core.jsonl ] && mv $S/core-m1/out6/instrument-core.jsonl $S/scratchAH/instrument-$arm.jsonl
[ -f $S/core-m1/out6/instrument-base.jsonl ] && mv $S/core-m1/out6/instrument-base.jsonl $S/scratchAH/instrument-$arm.jsonl
echo "exit $code wall $((t1-t0)) s"
tail -6 $S/scratchAH/tests-$arm.log
