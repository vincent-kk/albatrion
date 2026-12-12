#!/bin/bash
# Seeded fault: back up one builder file, apply a perl substitution, check it applied, run the subset, restore the
# file and check the restore. Usage: seedFault.sh <name> <file under settle/blueprintInput/utils> <perl expression>
C1=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15/contract-c1
NAME=$1; FILE=$C1/settle/blueprintInput/utils/$2; EXPR=$3; PATHS=${4:-$C1/out/subset.txt}
cp "$FILE" "$C1/out/$NAME.backup"
perl -0pi -e "$EXPR" "$FILE"
if cmp -s "$FILE" "$C1/out/$NAME.backup"; then echo "fault $NAME not applied"; exit 1; fi
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
timeout 590 node /Users/Vincent/Workspace/albatrion-worktrees/verify/node_modules/vitest/vitest.mjs run --config $C1/harness/config.mts --configLoader runner --project unit --reporter=dot $(cat $PATHS) > $C1/out/$NAME.console.txt 2>&1
cp "$C1/out/$NAME.backup" "$FILE"
cmp -s "$FILE" "$C1/out/$NAME.backup" && echo "restored"
mv $C1/out/run.jsonl $C1/out/$NAME.jsonl
grep -E "Tests " $C1/out/$NAME.console.txt
node $C1/harness/tables.mjs $C1/out/$NAME.jsonl | grep -E '"(fieldsCompared|disagreements)"|byCause' -A0
node -e 'const l=require("fs").readFileSync(process.argv[1],"utf8").trim().split("\n").map(JSON.parse).filter(x=>x.kind==="file");const c={};for(const x of l)for(const[k,v]of Object.entries(x.byCause))c[k]=(c[k]||0)+v;console.log(JSON.stringify(c))' $C1/out/$NAME.jsonl
