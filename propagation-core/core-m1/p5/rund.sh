#!/bin/zsh
# Usage: zsh rund.sh <calib|core> -- check D, one cell per process, sequential. calib: earlier against itself, three
# runs of 5 rounds per cell; core: core arm against earlier, one run of 5 rounds. Foreign-process check before and
# after each cell (vitest, yarn, tsx, build of another owner); an overlapped cell is repeated up to twice.
D=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1
EARLIER=/Users/Vincent/Workspace/albatrion-union-design/step-engine/stage6/bundles/earlier-engine-41c0ce5b0/index.mjs
mode=$1
mkdir -p $D/out5/d
foreign() { ps -Ao pid,command | grep -Ei 'vitest|yarn|tsx|rolldown|node .*build' | grep -v -e grep -e probe-core-6 -e "^ *$$ " ; }
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for sc in commit leaf-write object-write load load-defaults context-change subtree-reset; do
  for n in 64 256 1024 4096; do
    if [[ $mode == calib ]]; then runs=(1 2 3); arm=earlier2; else runs=(1); arm=core; fi
    for r in $runs; do
      for attempt in 1 2 3; do
        before=$(foreign)
        node --expose-gc --import tsx --import $D/p5/register.mjs $D/p5/driver5.mts $EARLIER $arm $sc $n 5 $D/out5/d/$mode-$sc-$n-$r.json 2>&1 | tail -1
        after=$(foreign)
        if [[ -z "$before$after" ]]; then break; fi
        echo "OVERLAP $sc=$n run $r attempt $attempt: $before$after"
      done
    done
  done
done
echo DONE $mode
