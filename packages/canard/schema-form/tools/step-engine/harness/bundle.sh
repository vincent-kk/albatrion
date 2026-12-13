#!/bin/zsh
# Build the product package and check the compiled engine through a public commit.
set -e
source "${0:A:h:h}/paths.sh"
H=${0:A:h:h}
L=$1
[[ -n "$L" && "$L" != *[^A-Za-z0-9_-]* ]] || { echo 'Usage: bundle.sh <label>' >&2; exit 1; }
mkdir -p "$H/out/tmp"
export TMPDIR="$H/out/tmp"
export TSX_DISABLE_CACHE=1
cd "$STEP_PACKAGE_ROOT"
node "$H/harness/bundle-build.mjs" "$L" || exit 1
node --import tsx "$H/baselines/check-bundle.mts" "$H/out/bundle-$L/index.mjs" \
  "$STEP_PACKAGE_ROOT/src/core/engine" --product
