#!/bin/zsh
# Payment 1c tier 3, after every tier-2 process has ended: the load average, the 18 time cells against the
# earlier-engine bundle (rund.sh bundle, 1 warm-up + 5 rounds), then calls per operation for the six scenarios at three
# widths with counts.mts's `source` variant and its register hook (the contract path). Usage: zsh tier3.sh <label>
H=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15
S=$H/core-m1
L=$1
PKG=/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
T=$H/out/$L-walls.txt
: > $T
zsh $H/harness/ownCopy.sh $H >> $T 2>&1 || { echo "FAIL: the copy runs scripts of another copy; nothing was measured" >> $T; exit 1; }
zsh $H/harness/bundle.sh "$L" > $H/out/$L-bundle.log 2>&1 || { cat $H/out/$L-bundle.log; exit 1; }
uptime >> $T
t0=$(date +%s)
cells=()
for sc in commit leaf-write object-write context-change subtree-reset load-defaults; do for n in 64 256 1024; do cells+=("$sc=$n"); done; done
zsh $H/harness/rund.sh bundle 5 $H/out/bundle-$L/index.mjs $cells > $H/out/$L-time.log 2>&1 || exit 1
echo "time cells $(( $(date +%s) - t0 )) s" >> $T
uptime >> $T
cd $PKG
t0=$(date +%s)
for sc in commit leaf-write object-write context-change subtree-reset load-defaults; do
  node --import tsx --import $H/harness/register-direct.mjs $S/scratchq1/counts.mts $sc 64,256,1024 $H/out/$L-counts-$sc.json source > $H/out/$L-counts-$sc.log 2>&1
done
echo "counts $(( $(date +%s) - t0 )) s" >> $T
date '+end %H:%M:%S' >> $T
