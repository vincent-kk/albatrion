#!/bin/zsh
# Usage: zsh final2.sh -- checks A and B on the final engine: final.sh, then item 5 (virtual mode) and item 6
# (array generator with injection rules in item templates), 8 seeds x 300 each.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
zsh $S/final.sh
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-types.mts virtual $seed 300 2>&1 | grep -E '^diff-types|^virtual|Error' | cut -c1-330; done
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-arr.mts $seed 300 reference $S/engine.ts inject 2>&1 | grep -E '^diff-arr|Error' | cut -c1-330; done
