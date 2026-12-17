#!/bin/zsh
set -eu
source "${0:A:h:h:h}/paths.sh"
D=${0:A:h:h:h}
O=${1:?Specify an output directory}
O=${O:A}
mkdir -p "$O"
zsh "$D/harness/instr/build.sh"
cd "$STEP_PACKAGE_ROOT"
node24=$(command -v node)
tier=(--max-opt=1 --always-sparkplug --no-concurrent-sparkplug)
"$node24" "${tier[@]}" --import tsx "$D/harness/sp4/gates.mts" counts "$O/counts.json"
"$node24" "${tier[@]}" --expose-gc --import tsx "$D/harness/sp4/gates.mts" instructions "$O/instructions.json"
python3 "$D/harness/sp4/compareWidth.py" "$O"
