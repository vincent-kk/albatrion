#!/bin/zsh
# Compare retired instructions and calling-thread CPU for fresh plain forms.
source "${0:A:h:h}/paths.sh"
set -eu
D=${0:A:h:h}
label=${1:?Usage: instr.sh <label> <other-copy> [scenario=size ...]}
if (( $# < 2 )); then
  other=$(step_baseline STEP_ENGINE_BR9) || exit $?
  shift
else
  other=$2
  shift 2
fi
zsh "$D/harness/instr/build.sh"
[[ -n $label && $label != *[^a-zA-Z0-9_-]* ]] || exit 2
current=${INSTR_CURRENT_COPY:-$STEP_PACKAGE_ROOT/src/core/engine}
current=${current:A}
other=${other:A}
[[ -f $other/harness/hook-direct.mjs && $other != $current ]] || exit 2
(( $# )) || set -- commit=64 commit=256 context-change=64 leaf-write=256
output=$D/out/$label-instr
mkdir -p "$output/tmp"
export TMPDIR=$output/tmp TSX_DISABLE_CACHE=1
export TSX_TSCONFIG_PATH="$STEP_PACKAGE_ROOT/tsconfig.json"
node24=$(command -v node)

# The functional check and arm loader cache instrumented bundles by source hash.
# Keep the result records and discard those temporary bundles, including the other copy.
discard_bundles() {
  local arm checksum
  for arm in current other; do
    [[ -f "$output/$arm.mjs" ]] || continue
    checksum=$(shasum -a 256 "$output/$arm.mjs") || continue
    if [[ -d "$D/out/bundle-cache" ]]; then
      find "$D/out/bundle-cache" -maxdepth 1 -type f -name "${checksum%% *}-*.mjs" -delete
    fi
    rm -f "$output/$arm.mjs"
  done
}
trap discard_bundles EXIT
baseline_stage=$(mktemp -d "$output/tmp/baseline.XXXXXXXX")
rmdir "$baseline_stage"
trap 'discard_bundles; rm -rf -- "$baseline_stage"' EXIT
python3 "$D/harness/stageBaseline.py" "$other" "$baseline_stage"
other=$baseline_stage
cd "$STEP_PACKAGE_ROOT"
if [[ -n ${INSTR_CURRENT_COPY:-} ]]; then
  node "$D/harness/bundle-build.mjs" --baseline "$current" "$output/current.mjs"
  "$node24" --import tsx "$D/baselines/check-bundle.mts" "$output/current.mjs" "$current"
else
  node "$D/harness/bundle-build.mjs" --copy "$current" "$output/current.mjs"
  "$node24" --import tsx "$D/baselines/check-bundle.mts" "$output/current.mjs" "$current" --product
fi
node "$D/harness/bundle-build.mjs" --baseline "$other" "$output/other.mjs"
"$node24" --import tsx "$D/baselines/check-bundle.mts" "$output/other.mjs" "$other"
# Fix the execution tier for the standing count. Optimizing runs are available for investigation.
tier=(--max-opt=1 --always-sparkplug --no-concurrent-sparkplug)
[[ ${INSTR_OPTIMIZING:-0} != 1 ]] || tier=()

# Each arm stays in its own isolate. Exchange one request and reply per slot
# so the saved CPU and instruction rows retain the original ABBA order.
measure_pair() (
  local cell=$1 rounds=3 scratch arm row round
  local current_pid='' other_pid='' requests replies
  local -A send_fd receive_fd
  local -a sequence
  [[ $cell == commit=64 ]] && rounds=5
  scratch=$(mktemp -d "$output/tmp/slots.XXXXXXXX") || return
  trap '
    [[ -z $current_pid ]] || kill "$current_pid" 2>/dev/null
    [[ -z $other_pid ]] || kill "$other_pid" 2>/dev/null
    rm -r "$scratch"
  ' EXIT
  for arm in current other; do
    mkfifo "$scratch/$arm-in" "$scratch/$arm-out" || return
    "$node24" "${tier[@]}" --expose-gc --import tsx "$D/harness/instr.mts" measure "$output" "$cell" "$arm" \
      < "$scratch/$arm-in" > "$scratch/$arm-out" &
    if [[ $arm == current ]]; then current_pid=$!; else other_pid=$!; fi
    exec {requests}>"$scratch/$arm-in" || return
    exec {replies}<"$scratch/$arm-out" || return
    send_fd[$arm]=$requests
    receive_fd[$arm]=$replies
    read -r -t 60 -u "$replies" row || return
    print -r -- "$row" > "$scratch/$arm.json"
  done
  for (( round=-1; round<rounds; round++ )); do
    sequence=(other current current other)
    (( round % 2 == 0 )) && sequence=(current other other current)
    for arm in "${sequence[@]}"; do
      print -r -u "${send_fd[$arm]}" -- "$round" || return
      read -r -t 60 -u "${receive_fd[$arm]}" row || return
      print -r -- "$row" >> "$scratch/slots.jsonl"
    done
  done
  wait "$current_pid" || return
  current_pid=''
  wait "$other_pid" || return
  other_pid=''
  "$node24" --import tsx "$D/harness/instr.mts" compare "$output" "$cell" "$scratch"
)

failed=0
for cell in "$@"; do
  measure_pair "$cell" || failed=1
done
exit $failed
