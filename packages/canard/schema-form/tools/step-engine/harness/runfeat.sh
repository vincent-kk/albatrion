#!/bin/zsh
# Usage: zsh runfeat.sh <family> <seeds...>. A product-routed difference is informational.
source "${0:A:h:h}/paths.sh"
set -eu
D=${0:A:h:h}
PKG="$STEP_PACKAGE_ROOT"
if (( $# < 2 )); then
  echo 'Usage: runfeat.sh <family> <seeds...>' >&2
  exit 2
fi
family=$1
shift
if [[ $family != [A-Za-z]* || $family == *[^A-Za-z0-9_-]* ]]; then
  echo 'Invalid feature family' >&2
  exit 2
fi
for seed in "$@"; do
  if [[ $seed != <-> && $seed != -<-> ]]; then
    echo "Invalid seed: $seed" >&2
    exit 2
  fi
done
cd "$PKG"
mkdir -p "$D/out"
mkdir -p "$D/out/tmp"
export TMPDIR="$D/out/tmp"
code=0
for seed in "$@"; do
  log="$D/out/feat-$family-$seed.log"
  failed=0
  node --import tsx \
    "$D/core-m1/p5/trace-feat.mts" "$family" "$seed" 300 > "$log" 2>&1 || failed=1
  grep '^feat family=' "$log" || failed=1
  if (( failed )); then
    sed '/^feat family=/d' "$log" >&2
    code=1
  fi
done
exit "$code"
