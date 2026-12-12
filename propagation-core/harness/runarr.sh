#!/bin/zsh
# Payment 2, unit AH: the array arm of check C2. Per seed: trace-arr on the product's engine (hook off) and through
# harness/router.mts (array roots on the contract path), then compare-arr. Outputs in arr-merge/scratchAH/.
D=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15
O=$D/scratchAH
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in "$@"; do
  node --import tsx $D/core-m1/p5/trace-arr.mts $seed 300 $O/arr$seed-product.jsonl > $O/arr$seed-product.log 2>&1
  tail -1 $O/arr$seed-product.log | cut -c1-400
  node --import tsx --import $D/harness/register.mjs $D/core-m1/p5/trace-arr.mts $seed 300 $O/arr$seed-new.jsonl > $O/arr$seed-new.log 2>&1
  tail -2 $O/arr$seed-new.log | cut -c1-600
  node $D/core-m1/p5/compare-arr.mts $O/arr$seed-new.jsonl $O/arr$seed-product.jsonl 2 > $O/arr$seed-compare.txt 2>&1
  tail -2 $O/arr$seed-compare.txt
done
