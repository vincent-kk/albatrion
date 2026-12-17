#!/bin/zsh
# Called by tier2.sh after rungates.sh. An optional probe name runs one check for diagnosis.
source "${0:A:h:h}/paths.sh"
set -u
D=${0:A:h:h}
PKG="$STEP_PACKAGE_ROOT"
label=${1:?Usage: standingChecks.sh <label> [probe]}
only=${2:-}
case $only in
  '')
    GATES_ROUTE_BASELINE=$(step_baseline GATES_ROUTE_BASELINE) || exit $?
    STEP_ENGINE_BR9=$(step_baseline STEP_ENGINE_BR9) || exit $?
    export GATES_ROUTE_BASELINE STEP_ENGINE_BR9
    ;;
  measure)
    GATES_ROUTE_BASELINE=$(step_baseline GATES_ROUTE_BASELINE) || exit $?
    export GATES_ROUTE_BASELINE
    ;;
  retiredInstructions|retiredInstructionsWide|perFieldVisitors)
    STEP_ENGINE_BR9=$(step_baseline STEP_ENGINE_BR9) || exit $?
    export STEP_ENGINE_BR9
    ;;
esac
O=$D/out/$label-standing
mkdir -p "$O/tmp"
cd "$PKG" || exit 1
export TSX_DISABLE_CACHE=1 TMPDIR=$O/tmp
typeset -i failed=0 ran=0

run() {
  local name=$1
  shift
  case $only in
    --without-baselines)
      case $name in measure|retiredInstructions|retiredInstructionsWide|perFieldVisitors) return 0;; esac
      ;;
    *) [[ -z $only || $only == $name ]] || return 0;;
  esac
  (( ran += 1 ))
  if "$@" > "$O/$name.log" 2>&1; then
    print -r -- "$name pass"
  else
    print -r -- "$name FAIL ($O/$name.log)"
    failed=1
  fi
}

reference() {
  node --import tsx "$@"
}

guard_probe() {
  reference "$D/harness/guardSeedAdmissionProbe.mts" || return
  python3 -c '
import json, sys
rows = [json.loads(line) for line in open(sys.argv[1]) if line.startswith("{")]
assert [row["seed"] for row in rows] == [1, 2, 3, 5, 7]
assert all(isinstance(row["gated"], dict) and not row["unproven"] for row in rows)
' "$O/guardSeedAdmissionProbe.log"
}

recursive_cohort() {
  local source=$1
  shift
  node --import tsx \
    --import "$D/harness/observeReferenceCohort.mjs" "$D/harness/recursive/$source.mts" || return
  python3 -c '
import json, sys
row = [json.loads(line) for line in open(sys.argv[1]) if line.startswith("{")][-1]
assert (row["scenes"], row["ops"], len(row["refused"])) == tuple(map(int, sys.argv[2:]))
assert row["bad"] == 0
assert all(scene["feature"] == "contract:ref" for scene in row["refused"])
' "$O/$source.log" "$@"
}

injection_cohort() {
  local name=$1 served=$2 operations=$3 refused=$4
  shift 4
  reference "$@" "$D/harness/checkInjectionCohort.mts" "$O/$name.json" || return
  python3 -c '
import json, sys
row = json.load(open(sys.argv[1]))
assert (row["served"], row["operations"], len(row["refused"])) == tuple(map(int, sys.argv[2:]))
assert row["differing"] == row["modelDiffering"] == 0
assert all(scene["feature"] == "contract:controls.injectTo" for scene in row["refused"])
' "$O/$name.json" "$served" "$operations" "$refused"
}

inject_seeds() {
  zsh "$D/harness/runfeat.sh" inject 1 2 3 4 5 6 7 8 || return
  local seeds=$(sed -nE 's/^feat family=inject seed=([1-8]) route=core ops=300 .* disagreements=0$/\1/p' "$O/injectSeeds.log")
  [[ $seeds == $'1\n2\n3\n4\n5\n6\n7\n8' ]]
}

retired_instructions() {
  local predecessor
  predecessor=$(step_baseline STEP_ENGINE_BR9) || return
  INSTR_OPTIMIZING=0 INSTR_RATIO_LIMIT=1.03 zsh "$D/harness/instr.sh" "$label-standing" "$predecessor"
}

retired_instructions_wide() {
  local predecessor
  predecessor=$(step_baseline STEP_ENGINE_BR9) || return
  INSTR_OPTIMIZING=0 INSTR_RATIO_LIMIT=1.03 zsh "$D/harness/instr.sh" "$label-standing-wide" "$predecessor" \
    object-write=256 object-write=1024 load-defaults=256
}

per_field_visitors() {
  zsh "$D/harness/fieldVisitorCounts.sh" "$O/field-visitors"
}

for probe in gateAssertions gateArrayAssertions arrayWriteAssertions gateContextAssertions gateDefectAssertions gateGuardAssertions \
    gateSelectionAssertions gateContextProof gateCounts gateArrayCounts gateContextCounts gateGuardCounts gateSelectionCounts \
    checkInjectionLineage injectionContextAssertions injectionCounts injectionPositions \
    referenceCounts referenceDepthOrigins referenceFirstSolve referenceNestedDemand referenceOccurrenceReads \
    referencePropertyDemand referencePropertyRefusal referenceSmoke referenceUnaryReaction; do
  run "$probe" reference "$D/harness/$probe.mts"
done
run budgetReportAssertions node --import tsx "$D/harness/budgetReportAssertions.mts"
run guardSeedAdmissionProbe guard_probe
run measure reference "$D/harness/measure.mts" "$D/out/$label-gates.json" 5
run checkInjectionCohort injection_cohort injection-cohort 41 206 20
run ungatedInjectionCohort injection_cohort injection-ungated-cohort 10 70 0 --import "$D/harness/ungated/registerUngated.mjs"
run check recursive_cohort check 12 76 4
run check-defaults recursive_cohort check-defaults 6 24 0
run check-graph recursive_cohort check-graph 3 18 0
run check-join recursive_cohort check-join 4 12 0
run check-frontier recursive_cohort check-frontier 0 0 7
run check-extended recursive_cohort check-extended 0 0 6
run check-incremental recursive_cohort check-incremental 0 0 3
run injectSeeds inject_seeds
run operationShapes zsh "$D/harness/shapeCheck.sh" "$O/shape"
run retiredInstructions retired_instructions
run retiredInstructionsWide retired_instructions_wide
run perFieldVisitors per_field_visitors
run gateWidth zsh "$D/harness/sp4/gateWidth.sh" "$O/gate-width"
print -r -- "standing checks run: $ran"
(( ran > 0 && failed == 0 ))
