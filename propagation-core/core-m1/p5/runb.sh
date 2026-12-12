#!/bin/zsh
# Usage: zsh runb.sh <seeds...> -- check B: trace each seed with the core entries (hook) and with the product's own
# engine, then compare. Logs: out5/b<seed>-{core,rebuilt}.jsonl, summary lines on stdout.
D=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in "$@"; do
  node --import tsx --import $D/p5/register.mjs $D/p5/trace-b.mts $seed 300 $D/out5/b$seed-core.jsonl 2>&1 | tail -1
  node --import tsx $D/p5/trace-b.mts $seed 300 $D/out5/b$seed-rebuilt.jsonl 2>&1 | tail -1
  node $D/p5/compare-b.mts $D/out5/b$seed-core.jsonl $D/out5/b$seed-rebuilt.jsonl 2 2>&1 | tail -12
done
