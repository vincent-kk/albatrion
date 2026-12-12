#!/bin/zsh
# XP: quality over the whole settle source (tests excluded) of one copy: eslint problems (harness/lint.sh's rule set, 8 in
# parallel), functions over 20 branches (harness/measure.mjs), duplicated 6-line windows (harness/dupes.mjs), import
# violations (harness/imports.mjs on propagation). Usage: zsh quality.sh <copy root> <label>
R=$1; L=$2
V=/Users/Vincent/Workspace/albatrion-worktrees/verify
O=$R/out/q-$L
mkdir -p $O
cd $V/packages/canard/schema-form
find $R/settle -name '*.ts' -not -path '*/__tests__/*' | sort > $O/files.txt
t0=$(date +%s)
xargs -P 8 -n 1 zsh $R/harness/lintone.sh $R < $O/files.txt > $O/eslint.txt 2>&1
echo "eslint problems $(grep -c ':[0-9]*:[0-9]*:' $O/eslint.txt) ($(( $(date +%s)-t0 )) s)"
node $R/harness/measure.mjs $(cat $O/files.txt) > $O/measure.txt 2>&1; grep -i 'over' $O/measure.txt | tail -3
node $R/harness/dupes.mjs $(cat $O/files.txt) > $O/dupes.txt 2>&1; tail -2 $O/dupes.txt
node $R/harness/imports.mjs $R/settle/propagation > $O/imports.txt 2>&1; echo "imports exit $? $(grep -ci violation $O/imports.txt) violation lines"; tail -2 $O/imports.txt
python3 /Users/Vincent/Workspace/albatrion/.seiri/tasks/step-engine-rebuild/scripts/model_cites.py $R/settle $V/packages/canard/schema-form/src/core/engine/assets/MODEL.md > $O/cites.txt 2>&1; tail -1 $O/cites.txt
