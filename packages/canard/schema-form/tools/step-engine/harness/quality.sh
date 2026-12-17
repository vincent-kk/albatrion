#!/bin/zsh
# Measure lint, function shape, duplication, import boundaries and model citations.
source "${0:A:h:h}/paths.sh"
label=${1:?Usage: quality.sh <label>}
[[ $label != *[^A-Za-z0-9_-]* ]] || exit 2
tool=$STEP_TOOL_ROOT
output=$tool/out/q-$label
mkdir -p "$output"
cd "$STEP_PACKAGE_ROOT" || exit 1

files=()
while IFS= read -r -d '' file; do files+=("$file"); done < <(
  find "$STEP_PACKAGE_ROOT/src/core/engine/processes/calculate" -name '*.ts' -not -path '*/__tests__/*' -print0
)
printf '%s\n' "${(@o)files}" > "$output/files.txt"
started=$SECONDS
printf '%s\0' "${files[@]}" |
  xargs -0 -P 8 -n 1 zsh "$tool/harness/lintone.sh" "$STEP_PACKAGE_ROOT/src/core/engine" > "$output/eslint.txt" 2>&1
printf 'eslint problems %s (%s s)\n' "$(grep -c ':[0-9]*:[0-9]*:' "$output/eslint.txt")" "$(( SECONDS - started ))"
node "$tool/harness/measure.mjs" "${files[@]}" > "$output/measure.txt" 2>&1
grep -i 'over' "$output/measure.txt" | tail -3
node "$tool/harness/dupes.mjs" "${files[@]}" > "$output/dupes.txt" 2>&1
tail -2 "$output/dupes.txt"
node "$tool/harness/imports.mjs" "$STEP_PACKAGE_ROOT/src/core/engine/processes/calculate/processes/settle" > "$output/imports.txt" 2>&1
printf 'imports exit %s, %s violation lines\n' "$?" "$(grep -ci violation "$output/imports.txt")"
tail -2 "$output/imports.txt"
python3 "$tool/scripts/model_cites.py" "$STEP_PACKAGE_ROOT/src/core/engine/processes/calculate" "$STEP_PACKAGE_ROOT/src/core/engine/assets/MODEL.md" > "$output/cites.txt" 2>&1
tail -1 "$output/cites.txt"
