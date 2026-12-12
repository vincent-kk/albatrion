#!/bin/zsh
# Build the product package with this copy's exact hook mapping; prove the output.
set -e
H=${0:A:h:h}
L=$1
[[ -n "$L" && "$L" != *[^A-Za-z0-9_-]* ]] || { echo 'Usage: bundle.sh <label>' >&2; exit 1; }
mkdir -p "$H/out/tmp"
export TMPDIR="$H/out/tmp"
export TSX_DISABLE_CACHE=1
cd "$H"
node "$H/harness/bundle-build.mjs" "$L" || exit 1
node --import tsx "$H/core-m1/p6/checkBundle.mts" "$H/out/bundle-$L/index.mjs" "$H" || exit 1
