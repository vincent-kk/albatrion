import { runInNewContext } from 'node:vm';

import { type WorkCounts, measurement } from './counts/counts';
import { prepareScenario } from './scenarios/prepareScenario';
import type { Scenario } from './scenarios/types';
import { sourceEngine } from './sourceEngine';

/**
 * Count a fresh scenario once, allowing V8 to interrupt a synchronous oversized cell.
 * @param scenario - Operation with its independent initial state
 * @returns Work counts or the time-cap status, with instrumentation always disarmed
 */
export function measureScenario(
  scenario: Scenario,
): WorkCounts | 'over the time cap' {
  const counts: WorkCounts = {
    solves: 0,
    discoveryLayouts: 0,
    maxDiscoveryLayoutsPerSolve: 0,
    solvedViewFieldVisits: 0,
    maxSolvedViewFieldVisitsPerSolve: 0,
    componentsEvaluated: 0,
    componentsSubstituted: 0,
    componentEntriesVisited: 0,
    maxComponentEntriesVisitedPerSolve: 0,
    maxProjectedNodesVisitedPerSolve: 0,
    projectedNodesVisited: 0,
    registersChanged: 0,
    maxFieldsBoundPerSolve: 0,
    unreachedRestarts: 0,
    liveCertificates: 0,
    loopBindingVisits: 0,
    equationEvaluations: 0,
    sourceLookups: 0,
    wholeRootReprojections: 0,
    projectionRepairs: 0,
    coldProjectionBindings: 0,
    projectionKeysCopied: 0,
    observedRootVersions: 0,
    dependencyPairTests: 0,
    graphRowsVisited: 0,
    equationsEnumerated: 0,
    dependencyRegistrations: 0,
    dependencyWriterLookups: 0,
    publicationIndexVisits: 0,
    publicationFieldVisits: 0,
    orderRankWalks: 0,
    draftRankWalks: 0,
    shiftedOccurrenceWrites: 0,
    sequenceNodeBuilds: 0,
    contributorPositionReads: 0,
    droppedHandleReads: 0,
    publicationVisits: 0,
    commitRecordVisits: 0,
    deliveryQueueVisits: 0,
    deliveryPendingVisits: 0,
    deliverySiblingVisits: 0,
    deliveries: 0,
  };
  const measure = () => {
    const run = prepareScenario(scenario, sourceEngine, () => {
      if (measurement.current) counts.deliveries++;
    });
    measurement.current = counts;
    run();
  };
  try {
    runInNewContext('measure()', { measure }, { timeout: 60_000 });
    counts.publicationVisits =
      counts.publicationFieldVisits + counts.publicationIndexVisits;
    return counts;
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT'
    )
      return 'over the time cap';
    throw error;
  } finally {
    measurement.current = undefined;
    measurement.isSolving = false;
    measurement.isSettlingComponent = false;
    measurement.isMeasuringLoop = false;
    measurement.isBindingInitialProjection = false;
    measurement.isReadingSource = false;
    measurement.isRankingDraft = false;
    measurement.isForwardingContributors = false;
    measurement.isBuildingSequence = false;
  }
}
