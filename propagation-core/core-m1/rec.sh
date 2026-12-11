#!/bin/zsh
# Usage: zsh rec.sh -- check B item 4 ($ref recursion): diff-rec.mts, 8 seeds x 300.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-rec.mts $seed 300 2>&1 | grep -E '^diff-rec|Error|^DISAGREE' | cut -c1-330; done
