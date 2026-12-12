#!/bin/zsh
# Payment 1c tier 2, by the coordinator's rule: the five differential scripts as separate processes together, the C3
# run beside them; each writes its log and wall seconds; `cmp` against fill-1's f1 logs after all have ended; then the
# plain-form comparison (C2) alone. Usage: zsh tier2.sh <label>
S=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1
H=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15
L=$1
PKG=/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
timed() { local name=$1; shift; local t0=$(date +%s); "$@"; echo "$name $(( $(date +%s) - t0 )) s" >> $H/out/$L-walls.txt; }
: > $H/out/$L-walls.txt
zsh $H/harness/ownCopy.sh $H >> $H/out/$L-walls.txt 2>&1 || { echo "DIFFERS: the copy runs scripts of another copy; nothing was run" >> $H/out/$L-walls.txt; exit 1; }
date '+start %H:%M:%S' >> $H/out/$L-walls.txt
timed final2 zsh -c "zsh $S/final2.sh > $S/out-m1/$L-final2.log 2>&1" &
timed finalc zsh -c "zsh $S/finalc.sh > $S/out-m1/$L-finalc.log 2>&1" &
timed finalc2 zsh -c "zsh $S/finalc2.sh > $S/out-m1/$L-finalc2.log 2>&1" &
timed diff-arr6c zsh -c "cd $PKG && for seed in 1 2 3 4 5 6 7 8; do node --import tsx $S/diff-arr6c.mts \$seed 300 reference $S/engine.ts 2>&1 | grep -E '^diff-arr|Error' | cut -c1-400; done > $S/out-m1/$L-diff-arr6c.log" &
timed runa zsh -c "zsh $S/p5/runa.sh 1 2 3 4 5 6 7 8 > $S/out-m1/$L-runa.log 2>&1" &
timed c3 zsh -c "zsh $H/harness/run.sh $L-c3 new > $H/out/$L-c3.txt 2>&1" &
wait
date '+parallel end %H:%M:%S' >> $H/out/$L-walls.txt
for k in final2 finalc finalc2 diff-arr6c runa; do
  if cmp -s $S/out-m1/$L-$k.log $S/out-m1/f1-$k.log; then echo "cmp $k identical"; else echo "cmp $k DIFFERS"; fi
done >> $H/out/$L-walls.txt
timed c2 zsh -c "zsh $H/harness/runa.sh 1 2 3 4 5 6 7 8 > $H/out/$L-c2.log 2>&1"
# The whole suite on the new path, every test file of both projects: a narrower rerun cannot see a test that fails for
# the first time. pass_table.py compares it with the base arm.
timed whole zsh -c "cd $PKG && node /Users/Vincent/Workspace/albatrion-worktrees/verify/node_modules/vitest/vitest.mjs run --config $H/harness/vitest.new.config.mts --configLoader runner --project unit --project render --reporter=dot --reporter=json --outputFile.json=$H/out/$L-whole.json src > $H/out/$L-whole.log 2>&1"
timed runarr zsh -c "zsh $H/harness/runarr.sh 1 2 3 4 5 6 7 8 > $H/out/$L-runarr.log 2>&1"
timed runarrtests zsh -c "zsh $H/harness/runarrtests.sh new > $H/out/$L-runarrtests.txt 2>&1"
timed counts zsh -c "zsh $H/harness/counts.sh $L > $H/out/$L-counts.txt 2>&1"
date '+end %H:%M:%S' >> $H/out/$L-walls.txt
