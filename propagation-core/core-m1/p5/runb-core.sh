#!/bin/zsh
# Usage: zsh runb-core.sh <seeds...> -- check B rerun after a core-side edit: trace with the core entries only and
# compare with the kept product-engine traces (out5/b<seed>-rebuilt.jsonl, unaffected by probe edits).
D=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in "$@"; do
  node --import tsx --import $D/p5/register.mjs $D/p5/trace-b.mts $seed 300 $D/out5/b$seed-core.jsonl 2>&1 | tail -1 | grep -v "^trace-b"
  node $D/p5/compare-b.mts $D/out5/b$seed-core.jsonl $D/out5/b$seed-rebuilt.jsonl 2 2>&1 | tail -8
done
