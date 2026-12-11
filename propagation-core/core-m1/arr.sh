#!/bin/zsh
# Usage: zsh arr.sh [judge] -- check B item 1: diff-arr.mts, 8 seeds x 300 operations. Output on stdout.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-arr.mts $seed 300 $1 2>&1 | grep -v -i -e deprecation -e trace-deprecation; done
