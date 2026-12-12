#!/bin/zsh
# Payment 1c: harness/lint.sh's rule set on newFiles.sh's list plus the files of the default fill unit and of this unit.
V=/Users/Vincent/Workspace/albatrion-worktrees/verify
P=/Users/Vincent/Workspace/albatrion-union-design/step-engine/arr-merge15
S=$P/settle
cd $V/packages/canard/schema-form
for f in $(zsh $P/harness/newFiles.sh) $S/propagation/react/utils/fillWaitingDefaults/**/*.ts $S/propagation/react/utils/compareMergeOrder.ts $S/propagation/settle/utils/popLowestRank.ts(N) $S/propagation/utils/queue/*.ts(N) \
  $S/blueprintInput/utils/{mergeSchemaFacets,describeSchema,readRow}.ts $S/blueprintInput/utils/sources/edgeSources.ts $S/blueprintInput/utils/describeBlueprint/describeEdge.ts \
  $S/propagation/utils/readings/buildOutput.ts $S/propagation/constants/empty.ts $S/propagation/commit/commit.ts \
  $S/publish/utils/outcome/utils/publishRuntimeFacts.ts $S/publish/utils/outcome/utils/publishReadingFields/publishSchemaFields.ts \
  $S/publish/utils/delivery/utils/takeRefreshMembers.ts $S/propagation/engine/utils/createPropagationEngine/utils/collectOutcome/composeSettledOutcome.ts; do
  rel=src/core/engine/${f#$P/}
  node $V/node_modules/eslint/bin/eslint.js --config eslint.config.js --rule 'import/no-unresolved: off' --format unix --stdin --stdin-filename $rel < $f
done
