#!/bin/zsh
# Usage: zsh all.sh -- A (scenario values vs reference), A differentials (regress.sh), B item 1 (arr.sh), B item 2 (diff-cyc 8 seeds).
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
node --import tsx $S/values.mts commit,leaf-write,object-write,load-defaults,context-change,array-front-insert,active-toggle,branch-switch,object-item-insert,object-item-remove,cycle-write,inject-write 1 0 2>&1 | grep -E '^scenario|DISAGREE|Error'
zsh $S/regress.sh
zsh $S/arr.sh
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-cyc.mts $seed 300 2>&1 | grep -E '^diff-cyc|Error'; done
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-inj.mts $seed 300 $S/engine.ts 2>&1 | grep -E '^diff-inj|Error' | cut -c1-260; done
