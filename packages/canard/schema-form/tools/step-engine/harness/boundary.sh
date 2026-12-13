#!/bin/zsh
# One boundary: tier 2 (differentials, repository tests, whole suite, array checks, counts), the quality measures,
# then, alone, the 18 time cells head to head against the bundle before arrays (h2h.sh), then the PASS table into out/<label>-pass.txt. Exits 1 when the
# table holds a row FAIL or NOT MEASURED. Usage: zsh boundary.sh <label>
source "${0:A:h:h}/paths.sh"
H="$STEP_TOOL_ROOT"
L=${1:?Specify a run label}
for name in GATES_BASELINE_RUN GATES_ROUTE_BASELINE STEP_ENGINE_BR9 STEP_ENGINE_UNIT_BASELINE STEP_ENGINE_BEFORE_ARRAYS_COUNTS STEP_ENGINE_BEFORE_ARRAYS_BUNDLE STEP_ENGINE_TEST_BASELINE STEP_ENGINE_DISTANCE_ROWS; do
  step_baseline "$name" >/dev/null || exit $?
done
mkdir -p "$H/out"
zsh $H/harness/tier2.sh $L > $H/out/$L-tier2.stdout 2>&1
zsh "$H/harness/quality.sh" "$L" > /dev/null 2>&1
zsh $H/harness/h2h.sh ${L}t > $H/out/$L-h2h.stdout 2>&1
python3 "$STEP_TOOL_ROOT/scripts"/pass_table.py "$L" ${L}t $H/out/q-$L > $H/out/$L-pass.txt 2>&1
cat $H/out/$L-pass.txt
if grep -q -E '\| (FAIL|-) \|' $H/out/$L-pass.txt; then echo "boundary: FAIL"; exit 1; fi
echo "boundary: pass"
