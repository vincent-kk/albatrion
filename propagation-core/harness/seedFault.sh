#!/bin/bash
# Payment 1, item 5: one seeded fault in the computing part, the contract suite run on it, the file restored.
# Usage: seedFault.sh <name> <file under settle/propagation/engine/utils/createPropagationEngine/utils> <perl expression>
P=/Users/Vincent/Workspace/albatrion-union-design/step-engine/mount-merge
NAME=$1; FILE=$P/settle/propagation/engine/utils/createPropagationEngine/utils/$2; EXPR=$3
mkdir -p $P/out/faults
cp "$FILE" "$P/out/faults/$NAME.backup"
perl -0pi -e "$EXPR" "$FILE"
if cmp -s "$FILE" "$P/out/faults/$NAME.backup"; then echo "fault $NAME not applied"; exit 1; fi
cd /Users/Vincent/Workspace/albatrion-worktrees/verify/packages/canard/schema-form
node --import tsx --test $P/settle/__tests__/engineContract.frame.test.ts > $P/out/faults/$NAME.txt 2>&1
cp "$P/out/faults/$NAME.backup" "$FILE"
cmp -s "$FILE" "$P/out/faults/$NAME.backup" && echo "$NAME restored"
grep -E "^ℹ (pass|fail)|AssertionError|message:" $P/out/faults/$NAME.txt | head -4
