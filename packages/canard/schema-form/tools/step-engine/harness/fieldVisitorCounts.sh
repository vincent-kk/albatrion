#!/bin/zsh
# Count the contract path at the three standing widths before checking the predecessor's visitors.
source "${0:A:h:h}/paths.sh"
set -eu
D=${0:A:h:h}
output=${1:?Usage: fieldVisitorCounts.sh <output directory> <predecessor records directory> <predecessor label>}
if (( $# == 1 )); then
  records=$(step_baseline STEP_ENGINE_BR9_COUNTS) || exit $?
  label=br9
else
  records=${2:?Specify the predecessor records directory}
  label=${3:?Specify the predecessor label}
fi
output=${output:A}
records=${records:A}
mkdir -p "$output"
cd "$STEP_PACKAGE_ROOT"
for scenario in commit leaf-write object-write context-change subtree-reset load-defaults; do
  node --import tsx "$STEP_PACKAGE_ROOT/tools/benchmarks/call-counts/counts.mts" \
    "$scenario" 64,256,1024 "$output/$scenario.json" > "$output/$scenario.log" 2>&1
done
python3 "$D/harness/compareFieldVisitorCounts.py" "$output" "$records" "$label"
