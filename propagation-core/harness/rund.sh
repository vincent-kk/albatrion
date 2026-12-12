#!/bin/zsh
# Usage: zsh rund.sh <calib|core> [rounds] [cells...] | bundle <rounds> <bundle path> [cells...]. calib: the
# earlier bundle against itself, three runs of 5 rounds per cell; core: the core arm against the earlier bundle, one run.
# Cells: commit, leaf-write, object-write, load-defaults, context-change, subtree-reset at 64 / 256 / 1,024 / 4,096
# (or the given "<scenario>=<n>" cells). Commit at 64 and 256 run 1,000 operations per slot (earlier under 0.1 ms), as
# part 1's reruns did. Foreign-process check before and after each cell; an overlapped cell is repeated up to twice.
D=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/core-m1
H=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15
EARLIER=/Users/Vincent/Workspace/albatrion-union-design/step-engine/stage6/bundles/earlier-engine-41c0ce5b0/index.mjs
mode=$1
rounds=${2:-5}
shift 2 2>/dev/null
mkdir -p $H/out/d
mkdir -p $H/out/tmp
export TMPDIR=$H/out/tmp
export TSX_DISABLE_CACHE=1
setopt pipefail
driver=$D/p6/driver6b.mts
node_options=(--expose-gc --import tsx)
if [[ $mode == bundle ]]; then
  bundle_path=$1
  shift
  [[ -f "$bundle_path" ]] || { echo "Missing bundle: $bundle_path" >&2; exit 1; }
  driver=$D/p6/driver6c.mts
else
  node_options+=(--import $H/harness/register-direct.mjs)
fi
foreign() { ps -Ao pid,command | grep -Ei 'vitest|yarn|tsx|rolldown|node .*build' | grep -v -e grep -e pay-1c -e "^ *$$ " ; }
cells=("$@")
if [[ ${#cells} -eq 0 ]]; then
  for sc in commit leaf-write object-write load-defaults context-change subtree-reset; do for n in 64 256 1024 4096; do cells+=("$sc=$n"); done; done
fi
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
for cell in $cells; do
  sc=${cell%=*}; n=${cell#*=}
  if [[ $mode == calib ]]; then runs=(1 2 3); arm=earlier2; else runs=(1); arm=core; fi
  if [[ $mode == bundle ]]; then arm=$bundle_path; fi
  forced=""
  if [[ $sc == commit && ( $n == 64 || $n == 256 ) ]]; then forced="ops=1000"; fi
  for r in $runs; do
    for attempt in 1 2 3; do
      before=$(foreign)
      node $node_options "$driver" "$EARLIER" "$arm" $sc $n $rounds $H/out/d/$mode$rounds-$sc-$n-$r.json $forced 2>&1 | tail -1 || exit 1
      after=$(foreign)
      if [[ -z "$before$after" ]]; then break; fi
      echo "OVERLAP $sc=$n run $r attempt $attempt: $before$after"
    done
  done
done
echo DONE $mode
