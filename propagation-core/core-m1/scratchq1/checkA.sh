#!/bin/zsh
# Probe 6d check A: final2.sh, finalc.sh, finalc2.sh, the array differential of part 3 (8 seeds x 300) and p5/runa.sh (8 seeds), logs to out6d/<label>-*.log.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
L=$1
zsh $S/final2.sh > $S/out-q1/$L-final2.log 2>&1
zsh $S/finalc.sh > $S/out-q1/$L-finalc.log 2>&1
zsh $S/finalc2.sh > $S/out-q1/$L-finalc2.log 2>&1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-arr6c.mts $seed 300 reference $S/engine.ts 2>&1 | grep -E '^diff-arr|Error' | cut -c1-400; done > $S/out-q1/$L-diff-arr6c.log
zsh $S/p5/runa.sh 1 2 3 4 5 6 7 8 > $S/out-q1/$L-runa.log 2>&1
date '+%H:%M' > $S/out-q1/$L.done
