import { afterAll, expect } from 'vitest';

import { comparisonStats } from './fixtures/comparisonStats';
import './fixtures/observeReference';

// Load the canonical suites after Vitest has installed the reaction observers.
await import('../../../__tests__/step-reference/arrayEditMemory.test');
await import(
  '../../../__tests__/step-reference/arrayIdentityAndRuleBudgets.test'
);
await import('../../../__tests__/step-reference/automaticWrites.test');
await import('../../../__tests__/step-reference/batchSceneObservation.test');
await import('../../../__tests__/step-reference/batchSettlement.test');
await import('../../../__tests__/step-reference/boundaries.test');
await import('../../../__tests__/step-reference/budget.test');
await import('../../../__tests__/step-reference/callerOperations.test');
await import('../../../__tests__/step-reference/commit.test');
await import('../../../__tests__/step-reference/declarationFailures.test');
await import('../../../__tests__/step-reference/declarationOrder.test');
await import('../../../__tests__/step-reference/defaultBudget.test');
await import('../../../__tests__/step-reference/defaultDependencyOrder.test');
await import('../../../__tests__/step-reference/defaultOrder.test');
await import('../../../__tests__/step-reference/defaultPlacement.test');
await import(
  '../../../__tests__/step-reference/defaultsAndWriteBaselines.test'
);
await import('../../../__tests__/step-reference/departureSettingsByField.test');
await import('../../../__tests__/step-reference/detachedSubtreeReset.test');
await import('../../../__tests__/step-reference/edgeObservation.test');
await import('../../../__tests__/step-reference/emptyLeafSources.test');
await import('../../../__tests__/step-reference/equalReactionWrite.test');
await import('../../../__tests__/step-reference/exitPolicies.test');
await import('../../../__tests__/step-reference/extendedSubset.test');
await import('../../../__tests__/step-reference/formOutputReaders.test');
await import('../../../__tests__/step-reference/handlerAttachments.test');
await import('../../../__tests__/step-reference/handlerLayer.test');
await import('../../../__tests__/step-reference/inactiveReactionWrites.test');
await import('../../../__tests__/step-reference/initialArrayLength.test');
await import('../../../__tests__/step-reference/initialObjectPlaces.test');
await import('../../../__tests__/step-reference/initializationDecisions.test');
await import('../../../__tests__/step-reference/interactionReset.test');
await import('../../../__tests__/step-reference/itemFoldLoop.test');
await import('../../../__tests__/step-reference/itemFolds.test');
await import('../../../__tests__/step-reference/liveRuleAttachment.test');
await import('../../../__tests__/step-reference/nullAncestorInjection.test');
await import('../../../__tests__/step-reference/presentControlSettings.test');
await import('../../../__tests__/step-reference/referenceTemplates.test');
await import(
  '../../../__tests__/step-reference/relativePointerExpressions.test'
);
await import(
  '../../../__tests__/step-reference/reloadAndDeclarationOrder.test'
);
await import('../../../__tests__/step-reference/reloadOrdinaryForms.test');
await import('../../../__tests__/step-reference/reloadProjection.test');
await import('../../../__tests__/step-reference/reloadSavedValues.test');
await import(
  '../../../__tests__/step-reference/ruleLifetimeAndFormulaRecovery.test'
);
await import(
  '../../../__tests__/step-reference/scopedDeclarationFailures.test'
);
await import('../../../__tests__/step-reference/settlementBaselines.test');
await import('../../../__tests__/step-reference/settlementEdgeFailures.test');
await import(
  '../../../__tests__/step-reference/settlementFixedPointsAndEffects.test'
);
await import('../../../__tests__/step-reference/settlementSequence.test');
await import('../../../__tests__/step-reference/snapshotReset.test');
await import('../../../__tests__/step-reference/solve-state.test');
await import('../../../__tests__/step-reference/solveReadOrdering.test');
await import('../../../__tests__/step-reference/subset.test');
await import('../../../__tests__/step-reference/tuplePlaces.test');
await import('../../../__tests__/step-reference/typeIntersection.test');
await import('../../../__tests__/step-reference/virtualGroupReset.test');
await import('../../../__tests__/step-reference/virtualGroups.test');
await import(
  '../../../__tests__/step-reference/writeInvalidationAndState.test'
);
await import(
  '../../../__tests__/step-reference/writeOrderingAndRetention.test'
);

afterAll(() => {
  expect(comparisonStats.defaultDecisions).toBeGreaterThan(0);
  expect(comparisonStats.layers).toBeGreaterThan(0);
  process.stdout.write(JSON.stringify(comparisonStats) + '\n');
});
