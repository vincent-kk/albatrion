import { nodeFromJSONSchema } from '@/schema-form/__tests__/fixtures/nodeFromJSONSchema';

import { ValidationMode } from '../../../../types/state';
import { buildReachedViewEdit } from './buildReachedViewEdit';
import type { ReachedViewScenario } from './ReachedViewScenario';
import { reachedViewTrialState } from './reachedViewTrialState';
import type { ReachedViewCounts } from './reachedViewTrialState';

/**
 * Change one scalar after mounting a fixed extent of records.
 * @param width - Number of supplied records
 * @param scenario - One edit operation and its installed supply
 * @param calibrate - Isolated numeric-directory depth probe supplied by the bundled producer
 * @returns Work spent by the write through its observed output
 */
export function measureReachedView(
  width: number,
  scenario: ReachedViewScenario = 'installed-records',
  calibrate?: (width: number) => void,
): ReachedViewCounts {
  const input = Array.from({ length: width }, () => ({ value: 1 }));
  const index = Math.floor(width / 2);
  const edit = scenario === 'installed-records' ? {
    root: nodeFromJSONSchema({
    jsonSchema: {
      type: 'object',
      properties: {
        rows: {
          type: 'array',
          items: { type: 'object', properties: { value: { type: 'number' } } },
        },
      },
    },
    defaultValue: { rows: input },
    validationMode: ValidationMode.None,
    }),
    path: ['rows', index, 'value'],
    reached: [['rows', index, 'value']],
    value: 2,
    expected: { rows: input.map((item, ordinal) => ordinal === index ? { value: 2 } : item) },
  } : buildReachedViewEdit(scenario, width);
  const target = edit.root.find(`/${edit.path.join('/')}`);
  if (!target) throw new Error('Missing mounted trial scalar');
  const counts: ReachedViewCounts = {
    pops: 0, traversalOpens: 0, unchangedSiblings: 0,
    nativeOutputOpens: 0, nativePagedOpens: 0, shiftedRows: 0,
    priorLiveScan: 0, orderScan: 0, completedKeyScan: 0, departedRows: 0, completedDelta: 0,
    numericPageCopies: 0, maximumCopiesPerWrite: 0, copyDepthAtMax: 0, radixDigitReads: 0, radixRouteDigits: 0, radixKeyDigits: 0,
    radixLeafSearches: 0, radixLookupSteps: 0, radixRouteSteps: 0, radixSentinels: 0,
    publicationFinishVisits: 0, packedLinkPageCopies: 0,
    linkSteps: 0, linkPageHops: 0, maxLinkPageHops: 0, maxLinkKey: 0, maxLinkLevels: 0,
    contributorLinkSteps: 0, contributorLinkPageHops: 0, maxContributorLinkPageHops: 0, maxContributorLinkLevels: 0,
    contributorIdsIssued: 0,
    zeroWidthIntervals: 0,
    fullEnqueue: 0, openingSlotChecks: 0, terminalSlotChecks: 0,
    replacedContainerKeyChecks: 0, successChecks: 0, borrowedRuns: 0,
    borrowedRows: 0, borrowedReadingChecks: 0, reboundReadings: 0, borrowedObservations: 0, observationChildOpens: 0, localPublicationCaptures: 0,
    borrowedFlagReplays: 0, flagReportEntries: 0, storedFlagOccurrences: 0, storedFlagAttempts: 0,
    storedFlagReadProofs: 0, storedFlagAddressBuckets: 0, storedFlagEdges: 0,
    storedFlagOwnerBuckets: 0, storedFlagOwnerPaths: 0, selectedLiveFields: 0,
    publicationRepairIterations: 0, dormantRebindings: 0, lineageEntries: 0,
    formulaEvaluations: 0, formulaVisits: 0, keyAdvances: 0, borrowedRecords: 0,
    formulaComparisonPositions: 0, graphSortedElements: 0, graphWriterRows: 0, graphRegisterRows: 0, fieldsVisitedAfterLoadStart: 0, flagOccurrencesReinvoked: 0,
    rowsRewrittenForRangeIdentity: 0, rowsRewrittenForEqualSource: 0, occurrencesVisitedForOpeningScope: 0,
  };
  reachedViewTrialState.current = counts;
  reachedViewTrialState.reached = edit.reached;
  try {
    if (edit.apply) edit.apply(target);
    else target.setValue(edit.value);
    if (JSON.stringify(edit.root.outputValue) !== JSON.stringify(edit.expected))
      throw new Error('Measured edit changed a value outside the expected reach');
  } finally {
    reachedViewTrialState.current = undefined;
    reachedViewTrialState.reached = [];
  }
  const { numericPageCopies, maximumCopiesPerWrite } = counts;
  reachedViewTrialState.current = counts;
  try {
    calibrate?.(width);
    counts.copyDepthAtMax = counts.numericPageCopies - numericPageCopies;
  } finally {
    reachedViewTrialState.current = undefined;
    counts.numericPageCopies = numericPageCopies;
    counts.maximumCopiesPerWrite = maximumCopiesPerWrite;
  }
  return counts;
}
