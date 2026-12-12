#!/bin/zsh
# Payment 1, check C2: trace-b (probe 5's 8 seeds x 300 operations) with the entries routed by harness/router.mts
# (plain roots on the contract path), compared, key order included, with a product-engine trace of the same seed made
# in this run (out/b<seed>-product.jsonl). Both arms record every notification's options (trace-b's `options`
# argument), which the kept traces of probe 5 part 1 (core-m1/out5) do not hold.
D=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
mkdir -p $D/out
for seed in "$@"; do
  node --import tsx $D/core-m1/p5/trace-b.mts $seed 300 $D/out/b$seed-product.jsonl options > $D/out/b$seed-product.log 2>&1
  node --import tsx --import $D/harness/register.mjs $D/core-m1/p5/trace-b.mts $seed 300 $D/out/b$seed-new.jsonl options 2>&1 | tail -1 | cut -c1-400
  node $D/core-m1/p5/compare-b.mts $D/out/b$seed-new.jsonl $D/out/b$seed-product.jsonl 2 order 2>&1 | tail -8
done
