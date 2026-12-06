/** Reach and materialization work attributed to one caller write. */
export interface ReachedViewCounts {
  pops: number;
  traversalOpens: number;
  unchangedSiblings: number;
  nativeOutputOpens: number;
  nativePagedOpens: number;
  shiftedRows: number;
  priorLiveScan: number;
  orderScan: number;
  completedKeyScan: number;
  departedRows: number;
  completedDelta: number;
  numericPageCopies: number;
  maximumCopiesPerWrite: number;
  copyDepthAtMax: number;
  radixDigitReads: number;
  radixRouteDigits: number;
  radixLeafSearches: number;
  radixLookupSteps: number;
  radixRouteSteps: number;
  radixSentinels: number;
  radixKeyDigits: number;
  publicationFinishVisits: number;
  packedLinkPageCopies: number;
  zeroWidthIntervals: number;
  fullEnqueue: number;
  openingSlotChecks: number;
  terminalSlotChecks: number;
  replacedContainerKeyChecks: number;
  successChecks: number;
  borrowedRuns: number;
  borrowedRows: number;
  borrowedReadingChecks: number;
  reboundReadings: number;
  borrowedObservations: number;
  observationChildOpens: number;
  localPublicationCaptures: number;
  borrowedFlagReplays: number;
  flagReportEntries: number;
  storedFlagOccurrences: number;
  storedFlagAttempts: number;
  storedFlagReadProofs: number;
  storedFlagAddressBuckets: number;
  storedFlagEdges: number;
  storedFlagOwnerBuckets: number;
  storedFlagOwnerPaths: number;
  selectedLiveFields: number;
  formulaEvaluations: number;
  formulaVisits: number;
  formulaComparisonPositions: number;
  graphSortedElements: number;
  graphWriterRows: number;
  graphRegisterRows: number;
  keyAdvances: number;
  borrowedRecords: number;
  publicationRepairIterations: number;
  dormantRebindings: number;
  lineageEntries: number;
}

/** Test-only taps shared by the installed fixture and the instrumented engine. */
export const reachedViewTrialState: {
  current?: ReachedViewCounts;
  nativeDepth: number;
  observationDepth: number;
  formulaComparisonDepth: number;
  reached: readonly (readonly (string | number)[])[];
} = { nativeDepth: 0, observationDepth: 0, formulaComparisonDepth: 0, reached: [] };
