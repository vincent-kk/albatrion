#!/bin/zsh
# One boundary: tier 2 (differentials, repository tests, whole suite, array checks, counts), the quality measures,
# then, alone, the 18 time cells head to head against the bundle before arrays (h2h.sh), then the PASS table into out/<label>-pass.txt. Exits 1 when the
# table holds a row FAIL or NOT MEASURED. Usage: zsh boundary.sh <label>
H=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15
L=$1
zsh $H/harness/tier2.sh $L > $H/out/$L-tier2.stdout 2>&1
zsh $H/harness/quality.sh $H $L > /dev/null 2>&1
zsh $H/harness/h2h.sh ${L}t > $H/out/$L-h2h.stdout 2>&1
python3 /Users/Vincent/Workspace/albatrion/.seiri/tasks/step-engine-rebuild/scripts/pass_table.py $H $L ${L}t $H/out/q-$L > $H/out/$L-pass.txt 2>&1
cat $H/out/$L-pass.txt
if grep -q -E '\| (FAIL|-) \|' $H/out/$L-pass.txt; then echo "boundary: FAIL"; exit 1; fi
echo "boundary: pass"
