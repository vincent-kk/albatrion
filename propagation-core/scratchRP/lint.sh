#!/bin/zsh
# Unit RP: harness/lint.sh's rule set (as lint1c.sh runs it) on the files this unit changed or added.
V=/Users/Vincent/Workspace/albatrion-worktrees/verify
P=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15
cd $V/packages/canard/schema-form
for f in $(cat $P/scratchRP/changed.txt); do
  rel=src/core/engine/${f#$P/}
  node $V/node_modules/eslint/bin/eslint.js --config eslint.config.js --rule 'import/no-unresolved: off' --format unix --stdin --stdin-filename $rel < $f
done
