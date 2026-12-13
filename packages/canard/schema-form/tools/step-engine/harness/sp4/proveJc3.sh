#!/bin/zsh
source "${0:A:h:h:h}/paths.sh"
set -eu
D=${0:A:h:h:h}
current=${1:-$D}
other=${2:-}
[[ -n $other ]] || other=$(step_baseline STEP_ENGINE_BR9) || exit $?
current=${current:A}
other=${other:A}
O=$D/out/jc3-shared-instr
node24=$(command -v node)
mkdir -p "$O/tmp"
export TMPDIR=$O/tmp TSX_DISABLE_CACHE=1 INSTR_CURRENT_COPY=$current
export TSX_TSCONFIG_PATH="$STEP_PACKAGE_ROOT/tsconfig.json"
export INSTR_RATIO_LIMIT=1.03
for index in {01..10}; do
  if [[ $index == 01 ]]; then
    zsh "$D/harness/instr.sh" "jc3-isolated-$index" "$other"
  else
    zsh "$D/harness/instr.sh" "jc3-isolated-$index" "$other" leaf-write=256
  fi
done
unset INSTR_RATIO_LIMIT
probe=$D/harness/sp4/instrShared.mts
trap '
  for arm in current other; do
    [[ -f "$O/$arm.mjs" ]] || continue
    checksum=$(shasum -a 256 "$O/$arm.mjs")
    find "$D/out/bundle-cache" -maxdepth 1 -type f -name "${checksum%% *}-*.mjs" -delete
    rm -f "$O/$arm.mjs"
  done
  [[ -z ${baseline_stage:-} ]] || rm -rf -- "$baseline_stage"
' EXIT
baseline_stage=$(mktemp -d "$O/tmp/baseline.XXXXXXXX")
rmdir "$baseline_stage"
python3 "$D/harness/stageBaseline.py" "$other" "$baseline_stage"
cd "$STEP_PACKAGE_ROOT"
node "$D/harness/bundle-build.mjs" --copy "$current" "$O/current.mjs"
node "$D/harness/bundle-build.mjs" --copy "$baseline_stage" "$O/other.mjs"
for index in {01..10}; do
  "$node24" --max-opt=1 --always-sparkplug --no-concurrent-sparkplug --expose-gc --import tsx "$probe" "$O" leaf-write=256
  mv "$O/leaf-write=256.json" "$O/run-$index.json"
done
python3 "$D/harness/sp4/checkJc3.py" "$D/out" "$other/out/br9-standing/retiredInstructions.log"
