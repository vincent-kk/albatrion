#!/bin/zsh
# Usage: zsh rund5b.sh <calib|core> [rounds] [cells...] -- probe 5b check C, one cell per process, sequential. calib: the
# earlier bundle against itself, three runs of 5 rounds per cell; core: the core arm against the earlier bundle, one run.
# Cells: commit, leaf-write, object-write, load-defaults, context-change, subtree-reset at 64 / 256 / 1,024 / 4,096
# (or the given "<scenario>=<n>" cells). Commit at 64 and 256 run 1,000 operations per slot (earlier under 0.1 ms), as
# part 1's reruns did. Foreign-process check before and after each cell; an overlapped cell is repeated up to twice.
D=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge/core-m1
H=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge
EARLIER=/Users/Vincent/Workspace/albatrion-union-design/step-engine/stage6/bundles/earlier-engine-41c0ce5b0/index.mjs
mode=$1
rounds=${2:-5}
shift 2 2>/dev/null
mkdir -p $H/out/d
foreign() { ps -Ao pid,command | grep -Ei 'vitest|yarn|tsx|rolldown|node .*build' | grep -v -e grep -e pay-1c -e "^ *$$ " ; }
cells=("$@")
if [[ ${#cells} -eq 0 ]]; then
  for sc in commit leaf-write object-write load-defaults context-change subtree-reset; do for n in 64 256 1024 4096; do cells+=("$sc=$n"); done; done
fi
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for cell in $cells; do
  sc=${cell%=*}; n=${cell#*=}
  if [[ $mode == calib ]]; then runs=(1 2 3); arm=earlier2; else runs=(1); arm=core; fi
  forced=""
  if [[ $sc == commit && ( $n == 64 || $n == 256 ) ]]; then forced="ops=1000"; fi
  for r in $runs; do
    for attempt in 1 2 3; do
      before=$(foreign)
      node --expose-gc --import tsx --import $H/harness/register-direct.mjs $D/p6/driver6b.mts $EARLIER $arm $sc $n $rounds $H/out/d/$mode$rounds-$sc-$n-$r.json $forced 2>&1 | tail -1
      after=$(foreign)
      if [[ -z "$before$after" ]]; then break; fi
      echo "OVERLAP $sc=$n run $r attempt $attempt: $before$after"
    done
  done
done
echo DONE $mode
