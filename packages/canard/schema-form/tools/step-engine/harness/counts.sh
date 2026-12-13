#!/bin/zsh
# Calls per operation for the six scenarios at 64, 256 and 1,024 fields on the contract path (counts.mts's `source`
# variant, deterministic, a few seconds each), then the comparison with the counts before arrays: exits 1 when a
# scenario's calls grow with the form where they did not before. Usage: zsh counts.sh <label>
source "${0:A:h:h}/paths.sh"
H="$STEP_TOOL_ROOT"
L=$1
set -e
step_baseline STEP_ENGINE_BEFORE_ARRAYS_COUNTS >/dev/null
mkdir -p "$H/out"
zsh $H/harness/ownCopy.sh $H || exit 1
cd "$STEP_PACKAGE_ROOT"
for sc in commit leaf-write object-write context-change subtree-reset load-defaults; do
  node --import tsx $H/core-m1/fixtures/counters/counts.mts $sc 64,256,1024 $H/out/$L-counts-$sc.json source > $H/out/$L-counts-$sc.log 2>&1
done
python3 "$STEP_TOOL_ROOT/scripts"/counts_diff.py "$L"
