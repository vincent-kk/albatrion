#!/bin/zsh
# Usage: zsh runa.sh <seeds...> -- probe 5b check A: trace with the core entries (hook, replaced modules, identity
# check on) and compare with part 1's product-engine traces (out5/b<seed>-rebuilt.jsonl; the product is unchanged),
# key order included.
D=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in "$@"; do
  node --import tsx --import $D/p5/register.mjs $D/p5/trace-b.mts $seed 300 $D/out5/b$seed-core.jsonl 2>&1 | tail -1 | sed -E 's/kinds=[^ ]* //; s/core=[^ ]* //'
  node $D/p5/compare-b.mts $D/out5/b$seed-core.jsonl $D/out5/b$seed-rebuilt.jsonl 2 order 2>&1 | tail -8
done
