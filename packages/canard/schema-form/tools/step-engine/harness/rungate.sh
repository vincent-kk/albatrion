#!/bin/zsh
# Usage: zsh rungate.sh <seeds...>. One process and one route per seed.
source "${0:A:h:h}/paths.sh"
set -eu
D=${0:A:h:h}
PKG="$STEP_PACKAGE_ROOT"
if (( $# == 0 )); then
  echo 'Usage: rungate.sh <seeds...>' >&2
  exit 2
fi
cd "$PKG"
mkdir -p "$D/out"
mkdir -p "$D/out/tmp"
export TMPDIR="$D/out/tmp"
code=0
for seed in "$@"; do
  if [[ $seed != <-> && $seed != -<-> ]]; then
    echo "Invalid seed: $seed" >&2
    exit 2
  fi
  log="$D/out/gate-$seed.log"
  node --import tsx \
    "$D/core-m1/p5/trace-gate.mts" "$seed" 300 > "$log" 2>&1 || code=1
  if ! grep '^gate seed=' "$log"; then
    cat "$log" >&2
    code=1
  fi
done
exit "$code"
