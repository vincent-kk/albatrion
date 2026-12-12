#!/bin/zsh
# Module unit 1 check V: final2.sh, finalc.sh, finalc2.sh, the array differential diff-arr6c (8 seeds x 300), p5/runa.sh (8 seeds), then the calls per operation of commit and leaf-write at 64, 256, 1,024. Logs to out-m1/<label>-*.
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1
L=$1
zsh $S/final2.sh > $S/out-m1/$L-final2.log 2>&1
zsh $S/finalc.sh > $S/out-m1/$L-finalc.log 2>&1
zsh $S/finalc2.sh > $S/out-m1/$L-finalc2.log 2>&1
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-arr6c.mts $seed 300 reference $S/engine.ts 2>&1 | grep -E '^diff-arr|Error' | cut -c1-400; done > $S/out-m1/$L-diff-arr6c.log
zsh $S/p5/runa.sh 1 2 3 4 5 6 7 8 > $S/out-m1/$L-runa.log 2>&1
for sc in commit leaf-write; do node --import tsx $S/scratchq1/counts.mts $sc 64,256,1024 $S/out-m1/$L-counts-$sc.json > $S/out-m1/$L-counts-$sc.log 2>&1; done
date '+%H:%M' > $S/out-m1/$L.done
