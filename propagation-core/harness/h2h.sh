#!/bin/zsh
# Loaded by zsh. An explicit cell uses the harness's scenario=size syntax.
set -eu
C=${0:A:h:h}
S=${C:h}
PKG=/Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
label=${1:?Usage: h2h.sh <label> [scenario=size ...]}
shift
zsh "$C/harness/bundle.sh" "$label"

cells=("$@")
if (( ${#cells} == 0 )); then
  for scenario in commit leaf-write object-write context-change subtree-reset load-defaults; do
    for size in 64 256 1024; do
      cells+=("$scenario=$size")
    done
  done
fi

log="$C/out/$label-h2h.log"
: > "$log"
export TMPDIR="$C/out/tmp"
export TSX_DISABLE_CACHE=1
cd "$PKG"
failures=0
for cell in "${cells[@]}"; do
  scenario=${cell%=*}
  size=${cell##*=}
  args=()
  if [[ "$cell" == commit=64 || "$cell" == commit=256 ]]; then
    args+=(ops=200)
  fi
  result="$C/out/$label-h2h-$scenario-$size.json"
  line=$(node --expose-gc --import tsx "$C/core-m1/p6/driver6c.mts" \
    "$S/bundles-fixed/mount-merge/index.mjs" "$C/out/bundle-$label/index.mjs" \
    "$scenario" "$size" 3 "$result" "${args[@]}")
  print -r -- "$line" >> "$log"
  cellStatus=$(awk '/"ratioMedian":/ { print ($2 + 0 > 1.10 ? "WORSE" : "ok") }' "$result")
  if [[ "$cellStatus" != ok ]]; then
    failures=$((failures + 1))
    cellStatus=WORSE
  fi
  print -r -- "$cellStatus $line"
done

if (( failures )); then
  print -r -- "h2h: FAIL ($failures cells)"
  exit 1
fi
print -r -- 'h2h: pass'
