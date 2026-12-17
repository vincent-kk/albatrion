#!/bin/zsh
# Usage: zsh rungates.sh <label>. A scene is judged by the reference even when its public root is refused.
source "${0:A:h:h}/paths.sh"
set -eu
D=${0:A:h:h}
PKG="$STEP_PACKAGE_ROOT"
label=${1:?Usage: rungates.sh <label>}
if [[ $label != [A-Za-z0-9]* || $label == *[^A-Za-z0-9_-]* ]]; then
  echo 'Invalid run label' >&2
  exit 2
fi
GATES_BASELINE_RUN=$(step_baseline GATES_BASELINE_RUN) || exit $?
export GATES_BASELINE_RUN
cd "$PKG"
mkdir -p "$D/out"
export GATES_OUTPUT="$D/out/$label-gates.json"
mkdir -p "$D/out/tmp"
export TMPDIR="$D/out/tmp"
log="$D/out/$label-gates.log"
code=0
node --import tsx \
  "$D/judge/gates-def/run.mts" > "$log" 2>&1 || code=$?
cat "$log"
exit "$code"
