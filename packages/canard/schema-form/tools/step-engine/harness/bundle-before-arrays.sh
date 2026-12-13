#!/bin/zsh
# Freeze the engine before arrays without measuring it or writing to its source copy.
source "${0:A:h:h}/paths.sh"
set -e
H=${0:A:h:h}
B=$(step_baseline STEP_ENGINE_BEFORE_ARRAYS_COPY) || exit $?
O=$H/out/before-arrays/index.mjs
mkdir -p "${O:h}"
mkdir -p "$H/out/tmp"
export TMPDIR="$H/out/tmp"
export TSX_DISABLE_CACHE=1
stage=$(mktemp -d "$H/out/tmp/before-arrays.XXXXXXXX")
rmdir "$stage"
trap 'rm -rf -- "$stage"' EXIT
python3 "$H/harness/stageBaseline.py" "$B" "$stage"
B=$stage
cd "$STEP_PACKAGE_ROOT"
node "$H/harness/bundle-build.mjs" --baseline "$B" "$O" || exit 1
node --import tsx "$H/baselines/check-bundle.mts" "$O" "$B" || exit 1
