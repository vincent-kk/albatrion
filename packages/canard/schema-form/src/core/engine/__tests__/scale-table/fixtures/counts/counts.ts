/** One operation's work, measured at the engine's semantic boundaries. */
export interface WorkCounts {
  /** Calls entering Solve, including retries chosen by the operation. */
  solves: number;
  /** Fixed layouts entering settlement, with each discovery round counted. */
  discoveryLayouts: number;
  /** Most layouts visited by one Solve invocation. */
  maxDiscoveryLayoutsPerSolve: number;
  /** Frame visits used to assemble successful or diagnostic solved readings. */
  solvedViewFieldVisits: number;
  /** Most solved reading frames visited by one Solve invocation. */
  maxSolvedViewFieldVisitsPerSolve: number;
  /** Components entering evaluation, including discovery restarts. */
  componentsEvaluated: number;
  /** Components substituted from completed evidence without entering evaluation. */
  componentsSubstituted: number;
  /** Component entries entered across the measured operation. */
  componentEntriesVisited: number;
  /** Largest number of component entries entered in one Solve. */
  maxComponentEntriesVisitedPerSolve: number;
  /** Largest number of node visits by the projector and replayer in one Solve. */
  maxProjectedNodesVisitedPerSolve: number;
  /** Root entries and child route visits across the measured operation. */
  projectedNodesVisited: number;
  /** Actual register updates, including replay and rollback writes. */
  registersChanged: number;
  /** Largest count of initial field bindings in one Solve. */
  maxFieldsBoundPerSolve: number;
  /** Replaced certificates with identical canonical reads and topology. */
  unreachedRestarts: number;
  /** Largest completed layout-loop certificate collection. */
  liveCertificates: number;
  /** Occurrence visits by loop member binding scans. */
  loopBindingVisits: number;
  /** Executions of compiled controls and admitted non-expression gate tests. */
  equationEvaluations: number;
  /** Logical field-source reads in Solve, including caller and candidate views. */
  sourceLookups: number;
  /** Complete root projections triggered from an equation component. */
  wholeRootReprojections: number;
  /** Local projection repair calls triggered from an equation component. */
  projectionRepairs: number;
  /** Field selections bound during the initial projection of each layout. */
  coldProjectionBindings: number;
  /** Own keys and positions written to assembled branch values. */
  projectionKeysCopied: number;
  /** Distinct compound root versions forced by value or output readers. */
  observedRootVersions: number;
  /** Reader and writer pairs tested by the dependency construction. */
  dependencyPairTests: number;
  /** Current and prior adjacency rows inspected by relation installation. */
  graphRowsVisited: number;
  /** Occurrences bound by candidate collection, including rejected duplicates only once. */
  equationsEnumerated: number;
  /** Bound occurrences registered in the dependency index. */
  dependencyRegistrations: number;
  /** Indexed expansions of one writer's effect into the reader relation. */
  dependencyWriterLookups: number;
  /** Records indexed before publication. */
  publicationIndexVisits: number;
  /** Readings published to public records. */
  publicationFieldVisits: number;
  /** Rank reads of a lifetime through a publication order's parent links. */
  orderRankWalks: number;
  /** Those rank reads started by the publication draft resolving a predecessor rank. */
  draftRankWalks: number;
  /** Contributions written one occurrence at a time while a preorder interval is forwarded. */
  shiftedOccurrenceWrites: number;
  /** Rope branches built while a preorder contributor sequence is edited or sealed. */
  sequenceNodeBuilds: number;
  /** Positions of contributor handles resolved by walking their parent links. */
  contributorPositionReads: number;
  /** Predecessor handles a sealing contributor version reads because it drops them. */
  droppedHandleReads: number;
  /** Sum of the publication index walk and field publications. */
  publicationVisits: number;
  /** Records scanned in commit planning, interaction processing and installation. */
  commitRecordVisits: number;
  /** Deduplicated publication candidates reaching the event queue. */
  deliveryQueueVisits: number;
  /** Pending entries examined by the delivery wave. */
  deliveryPendingVisits: number;
  /** Sibling positions scanned to order the wave's subscribers. */
  deliverySiblingVisits: number;
  /** Calls of the scenario's subscribed listeners. */
  deliveries: number;
}

/** Measurement slot owned by the Vitest worker; fixture setup leaves it empty. */
export const measurement: {
  current?: WorkCounts;
  isSolving?: boolean;
  isSettlingComponent?: boolean;
  isMeasuringLoop?: boolean;
  isBindingInitialProjection?: boolean;
  isReadingSource?: boolean;
  isRankingDraft?: boolean;
  isForwardingContributors?: boolean;
  isBuildingSequence?: boolean;
} = {};
