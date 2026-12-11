#!/bin/zsh
# Payment 1, check C2: trace-b (probe 5's 8 seeds x 300 operations) with the entries routed by harness/router.mts
# (plain roots on the contract path), compared with the product-engine traces of probe 5 part 1, key order included.
D=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
mkdir -p $D/out
for seed in "$@"; do
  node --import tsx --import $D/harness/register.mjs $D/core-m1/p5/trace-b.mts $seed 300 $D/out/b$seed-new.jsonl 2>&1 | tail -1 | cut -c1-400
  node $D/core-m1/p5/compare-b.mts $D/out/b$seed-new.jsonl $D/core-m1/out5/b$seed-rebuilt.jsonl 2 order 2>&1 | tail -8
done
