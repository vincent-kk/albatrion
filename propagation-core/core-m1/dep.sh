#!/bin/zsh
# Usage: zsh dep.sh -- check B item 2 (inactive strategies): diff-types.mts departure mode, 8 seeds x 300.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-types.mts departure $seed 300 2>&1 | grep -E '^diff-types|Error|^NODE|^ROOT' | cut -c1-300; done
