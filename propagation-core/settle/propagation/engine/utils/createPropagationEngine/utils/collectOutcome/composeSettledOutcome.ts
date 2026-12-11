import type { OccurrenceRef } from '../../../../../../types/engineContract/formEngine';
import type { MisfitNotice, SettledOutcome, SourceChange } from '../../../../../../types/engineContract/operationOutcome';
import type { OperationScope } from '../../../../../types/operationScope';

/**
 * Put one operation's collected lists in the settled outcome's shape (plan-3 section 4): the entering lifetimes are
 * arrivals for a mount and reloads for a whole load; the boundary is `none` when nothing entered, no reading or source
 * changed, nothing was committed and no interaction was reset, else `final`. The lists the compiled scope never fills
 * are empty. Every member is present (an absent optional one is undefined): one literal shape, no conditional spread.
 * @param scope - What the operation did.
 * @param entering - Lifetimes that entered, in new-layout order.
 * @param readingChanges - Lifetimes whose reading object changed.
 * @param sourceChanges - Attributed source changes.
 * @param misfitNotices - Misfit readings to notice.
 * @returns The settled outcome; the given lists are used as they are.
 */
export function composeSettledOutcome(scope: OperationScope, entering: OccurrenceRef[], readingChanges: OccurrenceRef[],
  sourceChanges: SourceChange[], misfitNotices: MisfitNotice[]): SettledOutcome {
  const isNone = !entering.length && !readingChanges.length && !sourceChanges.length && !scope.commits && !scope.interactionResets;
  return {
    kind: 'settled', boundary: isNone ? 'none' : 'final', interactionResets: scope.interactionResets,
    departures: [], suspensions: [], arrivals: scope.entering === 'arrival' ? entering : [], resumptions: [],
    reloads: scope.entering === 'reload' ? entering : [], relocations: [], readingChanges, inactiveChanges: [], sourceChanges,
    interactionClears: [], misfitNotices, touches: scope.touches, reports: scope.reports, emission: scope.emission,
  };
}
