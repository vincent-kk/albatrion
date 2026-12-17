#!/bin/sh
# usage: sh run-twin.sh <worktree name> <label>
# Judges the Solve twin on $REPO-worktrees/<worktree>: lists the light
# unit set, finds the files whose import closure mocks a package module (their records are class
# "mocked"), runs the light set without the probe (skipped with JUDGE_ONLY=1), then with
# SCHEMA_FORM_SOLVE_TWIN=observe, one after the other, and prints the summary ending in PASS or FAIL
# against baseline-mocked.json beside this script (BASELINE=create writes it from this run).
# Output goes to $OUT (default: the directory of this script).
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=${OUT:-$HERE}
L=$2
PKG=$REPO-worktrees/$1/packages/canard/schema-form
V=../../../node_modules/vitest/vitest.mjs
export NODE_OPTIONS=--max-old-space-size=4096
cd $PKG || exit 1
[ -f src/core/engine/__tests__/solve-twin/installSolveTwin.ts ] || { echo "no Solve twin in $PKG"; exit 1; }
node $V list --project unit --filesOnly 2>/dev/null | grep -E "^\[unit\] " | cut -c8- | sort -u > $OUT/$L-all.txt
grep -vE "/(settle\.reference-preservation|batchDeclarativeWrites|settle\.fill-descendants|settle\.gated-default-expansion|settle\.recursive-fill|settle\.gate-binding-scenes|blueprint\.branchless-differential|settle\.latent(-scaling)?|blueprint\.owned-inline-counts|selfcheck-v5-notify|batchCallerReviewModel|scaleTable|virtualStorageModel\.round-five)(\.(workload|scaling|limits))?\.test\.ts$" $OUT/$L-all.txt | grep -vE "/(diag-si|gate-un-|gate-si-|examine-|probe-)[^/]*$" > $OUT/$L-light.txt
python3 -I $HERE/notJudged.py $PKG $OUT/$L-light.txt $OUT/$L-judged.txt $OUT/$L-notjudged.txt
date '+base start %s %H:%M:%S' > $OUT/$L-times.txt
[ -n "$JUDGE_ONLY" ] || xargs -n 4000 node $V --run --project unit --testTimeout 600000 --reporter=json --outputFile $OUT/$L-base.json < $OUT/$L-light.txt > $OUT/$L-base.stdout 2>&1
date '+twin start %s %H:%M:%S' >> $OUT/$L-times.txt
rm -f $OUT/$L-twin.jsonl
SCHEMA_FORM_SOLVE_TWIN=observe SCHEMA_FORM_SOLVE_TWIN_LOG=$OUT/$L-twin.jsonl xargs -n 4000 node $V --run --project unit --testTimeout 600000 --reporter=json --outputFile $OUT/$L-twin.json < $OUT/$L-light.txt > $OUT/$L-twin.stdout 2>&1
date '+end %s %H:%M:%S' >> $OUT/$L-times.txt
python3 -I $HERE/summarize.py $OUT $L "$HERE/baseline-mocked.json" "$(git -C $PKG rev-parse HEAD)" "$BASELINE" | tee $OUT/$L-summary.txt
