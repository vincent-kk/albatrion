#!/bin/zsh
# Usage: zsh final.sh -- checks A and B on the final engine: probe 3's all.sh (72 lines), then the item differentials
# (types presence+union, departure, select, edge, recursion) and the harness scenarios of the new verbs.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1
zsh $S/all.sh
zsh $S/types.sh
zsh $S/dep.sh
zsh $S/sel.sh
zsh $S/edge.sh
zsh $S/rec.sh
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
node --import tsx $S/values.mts subtree-reset,batch-write,type-misfit-write,departure-toggle,load 1 0 2>&1 | grep -E '^scenario|DISAGREE|Error'
