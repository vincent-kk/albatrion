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
  linkSteps: number;
  linkPageHops: number;
  maxLinkPageHops: number;
  maxLinkKey: number;
  maxLinkLevels: number;
  contributorLinkSteps: number;
  contributorLinkPageHops: number;
  maxContributorLinkPageHops: number;
  maxContributorLinkLevels: number;
  /** Largest contributor handle id allocated, plus one; ids are reissued, so it follows the largest live id. */
  contributorIdsIssued: number;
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
  /** Fields the view visits at or after the Solve's load start, over every Solve of the edit. */
  fieldsVisitedAfterLoadStart: number;
  /** Borrowed flag occurrences re-invoked because a recorded change reached one of their reads or their host. */
  flagOccurrencesReinvoked: number;
  /** Rows rewritten at CheckpointRows.record where every compared fact but a child range's object is equal in content. */
  rowsRewrittenForRangeIdentity: number;
  /** Rows rewritten there where every compared fact but the source's object is equal, the source equal in value. */
  rowsRewrittenForEqualSource: number;
  /** Occurrences visited under /holder/box other than its filled child (the opening-extent scenarios' box). */
  occurrencesVisitedForOpeningScope: number;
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
  linkDepth: number;
  contributorDepth: number;
  reached: readonly (readonly (string | number)[])[];
  /** Positions the current Solve's view visited, counted against its load start when the traversal ends. */
  visitedPositions: number[];
} = { nativeDepth: 0, observationDepth: 0, formulaComparisonDepth: 0, linkDepth: 0, contributorDepth: 0, reached: [], visitedPositions: [] };
