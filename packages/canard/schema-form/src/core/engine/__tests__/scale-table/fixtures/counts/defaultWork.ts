/** Fresh counters for one operation, shared by the instrumented source modules. */
export function createDefaultWork() {
  return {
    solves: 0,
    candidateInspections: 0,
    latentCandidateInspections: 0,
    waitVertices: 0,
    waitIncidences: 0,
    waitPrefixProbes: 0,
    closureSeedIncidences: 0,
    closureSteps: 0,
    closureEdgeVisits: 0,
    comparatorCalls: 0,
    dependencyAddressVisits: 0,
    dependencyWaitingVisits: 0,
    waitingEquationChecks: 0,
    dependencyUpstreamVisits: 0,
    dependencyPredecessorVisits: 0,
    defaultPairExaminations: 0,
    dependencyReadTests: 0,
    defaultPlaceVisits: 0,
    selectedPlacesCollected: 0,
    latentPlacesCollected: 0,
    capturedOccurrences: 0,
    protectionScopesExamined: 0,
    priorAnchorsCopied: 0,
    protectionOwnershipTests: 0,
    priorDefaultKeysCopied: 0,
    loadTypeEntries: 0,
    loadStrategyEntries: 0,
    instancePathEntries: 0,
    previouslyLiveVisits: 0,
    liveOrderVisits: 0,
    slotEntriesCloned: 0,
    changedSlotBindings: 0,
    changedAttachmentRecipes: 0,
  };
}

/** Integer counts keyed by the work observed at each probe. */
export type DefaultWork = ReturnType<typeof createDefaultWork>;

/** Runtime measurement state for the isolated instrumented engine. */
export const defaultMeasurement: {
  current?: DefaultWork;
  isProtectionWrite: boolean;
} = { isProtectionWrite: false };
