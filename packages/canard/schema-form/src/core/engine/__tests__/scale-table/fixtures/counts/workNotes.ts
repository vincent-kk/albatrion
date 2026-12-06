import type { WorkCounts } from './counts';

/** Boundaries of the observed work units, including allocations with no counter. */
export const workNotes = {
  componentsSubstituted: 'Counts completed components substituted without entering settleComponent. Blocked components are excluded.',
  componentEntriesVisited: 'Visits to component entries in execution order, including substituted and blocked components.',
  maxComponentEntriesVisitedPerSolve: 'Largest number of component entries visited in one Solve.',
  maxProjectedNodesVisitedPerSolve: 'Largest per-Solve total of root entries and child route visits.',
  projectedNodesVisited: 'Counts root projector and repair entries and each child route inspected, including reused contributions. Plain keys and non-projector tree walks are separate.',
  componentsEvaluated: 'Components entering evaluation, including discovery restarts.',
  registersChanged: 'Actual register updates, including replay and rollback writes.',
  maxFieldsBoundPerSolve: 'Largest count of initial field bindings in one Solve.',
  unreachedRestarts: 'Replaced certificates with identical canonical reads and topology.',
  liveCertificates: 'Peak size of either the completed-component table or the adjacent-layout loop evidence.',
  loopBindingVisits: 'Occurrence visits by loop member binding scans.',
  solves:
    'Counts Solve entries, including retries. Work within one Solve is separate.',
  discoveryLayouts: 'Counts fixed layout entries, including each discovery round.',
  maxDiscoveryLayoutsPerSolve: 'Largest number of layout entries in one Solve.',
  solvedViewFieldVisits: 'Counts every pending solved or diagnostic reading frame.',
  maxSolvedViewFieldVisitsPerSolve: 'Largest number of solved or diagnostic frame visits in one Solve.',
  equationEvaluations:
    'Counts compiled evaluator execution and admitted non-expression tests. Memo hits and internal predicate work are excluded.',
  sourceLookups:
    'Counts logical source gets in Solve. Overlay delegation and source access outside Solve are excluded.',
  wholeRootReprojections:
    'Counts full root projections inside an equation component. Initial layout and diagnostic projections are excluded.',
  projectionRepairs:
    'Counts local projection repairs attempted after a changed register.',
  coldProjectionBindings:
    'Counts bindings during initial layout projection, independently of register repairs.',
  projectionKeysCopied:
    'Counts own keys and positions written by branch assembly, including initial layouts. Split raw reconstruction is separate.',
  observedRootVersions:
    'Counts compound root versions that an observer materializes through either value channel.',
  dependencyPairTests:
    'Counts visits to the general dependency predicate for one reader and one writer.',
  graphRowsVisited:
    'Counts each writer row installed and each old or new adjacency row read by installation and partition repair. Scheduling traversal is separate.',
  equationsEnumerated:
    'Counts the ordered occurrences returned by actual candidate collection. Reused occurrences are excluded.',
  dependencyRegistrations:
    'Counts bound occurrences inserted into an invocation-local dependency index.',
  dependencyWriterLookups:
    'Counts expansions of one writer through the indexed output and auxiliary channels.',
  publicationIndexVisits:
    'Counts the pre-publication live-record index walk. Other publication passes are excluded.',
  publicationFieldVisits:
    'Counts calls publishing one field reading. Other publication passes are excluded.',
  orderRankWalks:
    'Counts PublicationOrder.position calls, each walking parent links from one lifetime to the root. Range reads and link writes are excluded.',
  draftRankWalks:
    'Counts the orderRankWalks started inside PublicationDraft.__priorRank__. Slot lookups and other order readers are excluded.',
  shiftedOccurrenceWrites:
    'Counts handles placed one at a time inside PreorderContributors.advanceFrom. Interval splices are excluded.',
  sequenceNodeBuilds:
    'Counts createPublicationBranch calls inside PreorderContributors edits, seals, withdrawals and tail overwrites. Publication order and draft branches are excluded.',
  contributorPositionReads:
    'Counts PreorderContributors parent-link position walks of one handle. Sequence range reads are excluded.',
  droppedHandleReads:
    'Counts predecessor handles PreorderContributors reads as dropped while sealing a version.',
  publicationVisits:
    'Adds publication index and field visits. Ancillary publication passes are excluded.',
  commitRecordVisits:
    'Counts explicit instrumented commit scans. Nested materialization and local follow-up passes are excluded.',
  deliveryQueueVisits:
    'Counts live deduplicated publication candidates reaching value-event comparison. Watch-index traversal and earlier candidate collection are excluded.',
  deliveryPendingVisits:
    'Counts pending entries visited by the wave listener scan from both settlement and queued non-settlement events. Queue packing and listener iteration are excluded.',
  deliverySiblingVisits:
    'Counts sibling entries scanned to build document-order indexes for a wave. Comparisons and ancestor walks are excluded.',
  deliveries: 'Counts listener calls only.',
  allocations:
    'No count. Published-field visits are the closest observation and include retained records.',
} satisfies Record<keyof WorkCounts | 'allocations', string>;
