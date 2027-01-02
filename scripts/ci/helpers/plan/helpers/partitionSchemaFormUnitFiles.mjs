/** What a file costs beside its tests: starting it and loading its imports. */
const fileMilliseconds = 1000;

/**
 * What the tests of a file cost in a CI job, which decides the shards: the time of a local run of every group, times 2.4, the median
 * ratio of the files that both a local run and a CI job finished. Only files of two seconds and more are listed. A new slow file needs a
 * line here, or its shard takes longer than the others.
 */
const testMilliseconds = {
  "src/__tests__/importModel.test.ts": 34500,
  "src/__tests__/pointerIsolation.test.ts": 3500,
  "src/__tests__/publicSurface.test.ts": 23400,
  "src/__tests__/publishedReactTypes.round-five.test.ts": 8900,
  "src/__tests__/publishedResolution.test.ts": 8200,
  "src/components/FieldProxy/components/FieldInputBridge/__tests__/layoutCounts.test.ts": 5000,
  "src/components/Form/__tests__/Form.renderCounts.test.ts": 4600,
  "src/core/__tests__/dependencyDirection.test.ts": 6300,
  "src/core/__tests__/regression/selfcheck-v5-notify.scaling.test.ts": 7500,
  "src/core/__tests__/remount-equivalence/corpus.test.ts": 4900,
  "src/core/__tests__/remount-equivalence/targeted.test.ts": 5300,
  "src/core/engine/__tests__/absentRows.test.ts": 3500,
  "src/core/engine/__tests__/absentRows.workload.test.ts": 61600,
  "src/core/engine/__tests__/alternativeTypes.test.ts": 4600,
  "src/core/engine/__tests__/blueprint.branchless-differential.scaling.test.ts": 3700,
  "src/core/engine/__tests__/boundaryTable.test.ts": 8700,
  "src/core/engine/__tests__/declarativeWriteRoutingModel.test.ts": 21600,
  "src/core/engine/__tests__/differential-probe/causalBudgetBranching.workload.test.ts": 23800,
  "src/core/engine/__tests__/differential-probe/probe.workload.test.ts": 40800,
  "src/core/engine/__tests__/errorsOfTurnedForms.workload.test.ts": 231400,
  "src/core/engine/__tests__/keptErrors.workload.test.ts": 8500,
  "src/core/engine/__tests__/levelsOfWays.scaling.test.ts": 8900,
  "src/core/engine/__tests__/literalConditions.workload.test.ts": 24500,
  "src/core/engine/__tests__/modelAnswers.workload.test.ts": 64600,
  "src/core/engine/__tests__/multipliedWays.workload.test.ts": 2400,
  "src/core/engine/__tests__/nodesOfTurnedForms.workload.test.ts": 389500,
  "src/core/engine/__tests__/ownValueWrites.test.ts": 5100,
  "src/core/engine/__tests__/referenceInAlternative.test.ts": 10200,
  "src/core/engine/__tests__/resetAnswers.workload.test.ts": 37100,
  "src/core/engine/__tests__/restatedRules.workload.test.ts": 175700,
  "src/core/engine/__tests__/sharedConditionRoles.test.ts": 19200,
  "src/core/engine/__tests__/shownByPlace.workload.test.ts": 8300,
  "src/core/engine/__tests__/shownByWay.workload.test.ts": 28400,
  "src/core/engine/__tests__/shownChildren.workload.test.ts": 99400,
  "src/core/engine/__tests__/step-reference/batchSettlement.workload.test.ts": 61300,
  "src/core/engine/__tests__/step-reference/causalBudgetCreators.test.ts": 3800,
  "src/core/engine/__tests__/step-reference/causalBudgetLineage.workload.test.ts": 7900,
  "src/core/engine/__tests__/step-reference/causalBudgetSupplied.scaling.test.ts": 113100,
  "src/core/engine/__tests__/step-reference/causalBudgetSupplied.workload.test.ts": 134800,
  "src/core/engine/__tests__/step-reference/causalBudgetVolume.workload.test.ts": 19500,
  "src/core/engine/__tests__/step-reference/defaultBudget.dormantLineage.workload.test.ts": 9800,
  "src/core/engine/__tests__/step-reference/defaultBudget.scaling.test.ts": 2800,
  "src/core/engine/__tests__/step-reference/defaultBudget.test.ts": 4300,
  "src/core/engine/__tests__/step-reference/engine-readings/generatedRejectedSources.workload.test.ts": 11400,
  "src/core/engine/__tests__/step-reference/engine-readings/recursiveLoadDepth.workload.test.ts": 2700,
  "src/core/engine/__tests__/step-reference/frontEndParity.test.ts": 2700,
  "src/core/engine/__tests__/step-reference/generatedRejectedSources.workload.test.ts": 28200,
  "src/core/engine/__tests__/step-reference/mixedRecursiveFrontier.workload.test.ts": 49100,
  "src/core/engine/__tests__/step-reference/recursiveLoopCharge.workload.test.ts": 9700,
  "src/core/engine/__tests__/step-reference/recursiveMaterializationCharges.scaling.test.ts": 5000,
  "src/core/engine/__tests__/step-reference/referenceTemplates.declarationCharges.workload.test.ts": 5400,
  "src/core/engine/__tests__/step-reference/referenceTemplates.recursiveGrowth.workload.test.ts": 17200,
  "src/core/engine/__tests__/step-reference/reloadAndDeclarationOrder.workload.test.ts": 75000,
  "src/core/engine/__tests__/step-reference/sceneComparison.workload.test.ts": 63900,
  "src/core/engine/__tests__/step-reference/scheduleIndependence.workload.test.ts": 183900,
  "src/core/engine/__tests__/step-reference/stateReplay.workload.test.ts": 85400,
  "src/core/engine/__tests__/step-reference/suppliedRecursiveDepth.workload.test.ts": 3100,
  "src/core/engine/__tests__/tagErrors.workload.test.ts": 52500,
  "src/core/engine/__tests__/unanswered-areas/arrayDefaults.workload.test.ts": 117700,
  "src/core/engine/__tests__/unanswered-areas/arraySource.workload.test.ts": 56800,
  "src/core/engine/__tests__/unanswered-areas/overlay.workload.test.ts": 7400,
  "src/core/engine/__tests__/unanswered-areas/referenceSpellings.workload.test.ts": 306200,
  "src/core/engine/__tests__/unanswered-areas/unrelatedData.workload.test.ts": 166800,
  "src/core/engine/__tests__/unanswered-areas/unrelatedDeclarations.workload.test.ts": 497700,
  "src/core/engine/__tests__/unanswered-areas/writesFromExpressions.workload.test.ts": 172800,
  "src/core/engine/__tests__/undefinedSettings.test.ts": 6000,
  "src/core/engine/__tests__/wave-reference/suppliedRows.test.ts": 3100,
  "src/core/engine/__tests__/writtenOut.test.ts": 16300,
  "src/core/engine/foundations/utils/conditions/__tests__/impliesOneOf.test.ts": 4700,
  "src/core/engine/foundations/utils/walks/__tests__/walks.conditions.test.ts": 6600,
  "src/core/engine/processes/calculate/__tests__/operations/branchUnionSequence.test.ts": 5200,
  "src/core/engine/processes/calculate/__tests__/readings/rebuiltForms.workload.test.ts": 254400,
  "src/core/engine/processes/calculate/__tests__/readings/referenceRecursion.declarationCharges.workload.test.ts": 7200,
  "src/core/engine/processes/calculate/__tests__/readings/referenceRecursion.recursiveGrowth.workload.test.ts": 17200,
  "src/core/engine/processes/calculate/__tests__/settle.array-append.scaling.test.ts": 5000,
  "src/core/engine/processes/calculate/__tests__/settle.array-pop.scaling.test.ts": 5000,
  "src/core/engine/processes/calculate/__tests__/settle.child-selection-switches.workload.test.ts": 3200,
  "src/core/engine/processes/calculate/__tests__/settle.fixed-branch-transitions.workload.test.ts": 8900,
  "src/core/engine/processes/calculate/__tests__/settle.gate-mode-histories.scaling.test.ts": 13500,
  "src/core/engine/processes/calculate/__tests__/settle.gate-mode-histories.workload.test.ts": 8900,
  "src/core/engine/processes/calculate/__tests__/settle.gate-predicate-outputs.workload.test.ts": 21200,
  "src/core/engine/processes/calculate/__tests__/settle.gate-redecide-orders.test.ts": 12600,
  "src/core/engine/processes/calculate/__tests__/settle.requirements-termination.workload.test.ts": 14100,
  "src/core/engine/processes/calculate/processes/prepare/utils/__tests__/repeatLimit.workload.test.ts": 55800,
  "src/core/engine/processes/calculate/processes/reflect/__tests__/nodeOfConflictingTypes.test.ts": 3000,
  "src/core/engine/processes/calculate/processes/reflect/__tests__/nodeOfNarrowedTypes.workload.test.ts": 120400,
  "src/core/engine/processes/calculate/processes/settle/collect/__tests__/reportOrder.test.ts": 6100,
  "src/core/engine/processes/calculate/processes/settle/collect/__tests__/reportRank.test.ts": 7600,
  "src/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/closedInputs.test.ts": 15100,
  "src/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/discardInput.test.ts": 21300,
  "src/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/discardThrownInput.test.ts": 8600,
  "src/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/endedLifetimes.test.ts": 4100,
  "src/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/hiddenListEdits.test.ts": 3800,
  "src/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/recursiveGrowth.workload.test.ts": 72900,
  "src/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/recursiveLimits.test.ts": 21900,
  "src/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/recursiveStops.workload.test.ts": 35700,
  "src/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/settledInput.test.ts": 2400,
  "src/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/stoppedCalls.test.ts": 61500,
  "src/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/stoppedInputs.test.ts": 174000,
  "src/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/stoppedInputs.workload.test.ts": 564000,
  "src/core/engine/processes/calculate/processes/settle/wave/__tests__/firstLayouts.workload.test.ts": 24800,
  "src/core/engine/processes/calculate/processes/settle/wave/__tests__/handlersOfLevels.scaling.test.ts": 8000,
  "src/core/engine/processes/calculate/processes/settle/wave/__tests__/limits.scaling.test.ts": 5500,
  "src/core/engine/processes/calculate/processes/settle/wave/__tests__/limits.test.ts": 9500,
  "src/core/engine/processes/calculate/processes/settle/wave/__tests__/manyEntries.workload.test.ts": 10800,
  "src/core/engine/processes/calculate/processes/settle/wave/__tests__/manyRows.workload.test.ts": 12700,
  "src/core/engine/processes/calculate/processes/settle/wave/__tests__/movedFormulas.test.ts": 36400,
  "src/core/engine/processes/calculate/processes/settle/wave/__tests__/pathSteps.test.ts": 22500,
  "src/core/engine/processes/compile/compileBlueprintExpressions/__tests__/equality.evaluator.test.ts": 2600,
  "src/core/engine/processes/validate/__tests__/reentrantValidator.round-three.test.ts": 6000,
  "src/core/engine/processes/validate/__tests__/validation.route-attribution-work.scaling.test.ts": 5700,
  "src/core/engine/processes/validate/__tests__/validation.route-generated.workload.test.ts": 250200,
  "src/core/engine/processes/validate/__tests__/validation.route-matrix.test.ts": 19500,
  "src/core/engine/processes/validate/__tests__/validation.route-moved-definitions.workload.test.ts": 477500,
  "src/core/engine/processes/validate/__tests__/validation.route-oracle.test.ts": 5200,
  "src/core/engine/structures/record/navigation/__tests__/wildcardScale.round-four.scaling.test.ts": 2100,
  "src/types/__tests__/exactOptional.round-four.test.ts": 36100,
};

/**
 * Files that walk a whole table of answers. One of them outlasts a PR job, so every unit shard runs them all, and each judges
 * the share of the table that `SCHEMA_FORM_TABLE_SHARE` names (`takeTableShare` in the engine's test fixtures).
 */
export const tableFiles = [
  "src/core/engine/__tests__/boundaryAnswers.workload.test.ts",
  "src/core/engine/__tests__/resetForms.workload.test.ts",
  "src/core/engine/__tests__/validatedForms.workload.test.ts",
  "src/core/engine/processes/calculate/processes/settle/operate/utils/__tests__/stoppedReports.workload.test.ts",
  "src/core/engine/processes/calculate/processes/settle/wave/__tests__/snapshot.workload.test.ts",
];

/**
 * Gives every shard the table files and assigns the other unit files, the most expensive first, to the shard with the lowest
 * estimated cost.
 * @param {string[]} paths Unique POSIX file paths relative to the schema-form workspace.
 * @param {number} count Positive number of shards.
 * @returns {string[][]} Files in each shard: the table files, then the others by descending estimated cost.
 * @throws When a table file is not among the paths, as in a run of one test group.
 */
export function partitionSchemaFormUnitFiles(paths, count) {
  const missing = tableFiles.filter((path) => !paths.includes(path));
  if (missing.length > 0)
    throw new Error(
      `The run does not find ${missing.join(", ")}, so no shard would judge its table`,
    );
  const shards = Array.from({ length: count }, () => ({
    paths: [...tableFiles],
    milliseconds: 0,
  }));
  const files = paths
    .filter((path) => !tableFiles.includes(path))
    .map((path) => ({
      path,
      milliseconds: fileMilliseconds + (testMilliseconds[path] ?? 0),
    }))
    .sort(
      (a, b) => b.milliseconds - a.milliseconds || (a.path < b.path ? -1 : 1),
    );

  for (const { path, milliseconds } of files) {
    const shard = shards.reduce((lowest, candidate) =>
      candidate.milliseconds < lowest.milliseconds ? candidate : lowest,
    );
    shard.paths.push(path);
    shard.milliseconds += milliseconds;
  }
  return shards.map(({ paths }) => paths);
}
