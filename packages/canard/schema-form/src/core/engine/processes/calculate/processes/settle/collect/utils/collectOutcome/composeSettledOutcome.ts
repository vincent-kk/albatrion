import {
  OUTCOME_BOUNDARY_NONE,
  OUTCOME_KIND_SETTLED,
  WRITER_KIND_CALLER,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { OccurrenceRef } from '../../../../../structures/contract/types/calculator';
import type { MisfitNotice, Report, SettledOutcome, SourceChange } from '../../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../../structures/state/constants/empty';
import type { OperationScope } from '../../../../../structures/state/types/operationScope';
import {
  ENTERING_KIND_ARRIVAL,
  ENTERING_KIND_RELOAD,
} from '../../../constants/operationScope';

/**
 * Put one operation's collected lists in the settled outcome's shape (contract `SettledOutcome`): the entering lifetimes are
 * arrivals for a mount and reloads for a whole load, and lifetimes that began otherwise are arrivals; the boundary is
 * `none` when nothing entered, began, ended or moved, no reading or source changed, nothing was committed and no
 * interaction was reset, else `final`. The lists the compiled scope never fills are empty. Every member is present (an
 * absent optional one is undefined): one literal shape, no conditional spread.
 * @param scope - What the operation did.
 * @param entering - Lifetimes that entered, in new-layout order.
 * @param arrivals - Lifetimes that began outside a mount, in new-layout order.
 * @param continuations - Lifetimes that began for a field of an ended one.
 * @param readingChanges - Lifetimes whose reading object changed.
 * @param sourceChanges - Attributed source changes.
 * @param inactiveChanges - Continuing owners whose ordered entries changed.
 * @param misfitNotices - Misfit readings to notice.
 * @param reports - The operation reports in delivery order.
 * @returns The settled outcome; the given lists are used as they are.
 */
export function composeSettledOutcome(
  scope: OperationScope,
  entering: readonly OccurrenceRef[] = EMPTY_LIST,
  arrivals: readonly OccurrenceRef[] = EMPTY_LIST,
  continuations: SettledOutcome['continuations'] = EMPTY_LIST,
  readingChanges: readonly OccurrenceRef[] = EMPTY_LIST,
  sourceChanges: readonly SourceChange[] = EMPTY_LIST,
  misfitNotices: readonly MisfitNotice[] = EMPTY_LIST,
  inactiveChanges: readonly OccurrenceRef[],
  reports: readonly Report[],
): SettledOutcome {
  const isNone = !entering.length && !arrivals.length && !scope.departures.length && !scope.relocations.length && !readingChanges.length
    && !sourceChanges.length && !inactiveChanges.length && !scope.commits && !scope.interactionResets;
  return {
    kind: OUTCOME_KIND_SETTLED, boundary: isNone ? OUTCOME_BOUNDARY_NONE : 'final', interactionResets: scope.interactionResets,
    departures: scope.departures, arrivals: scope.entering === ENTERING_KIND_ARRIVAL ? entering : arrivals, continuations,
    reloads: scope.entering === ENTERING_KIND_RELOAD ? entering : EMPTY_LIST, relocations: scope.relocations, readingChanges, inactiveChanges, sourceChanges,
    misfitNotices, touches: isNone ? scope.touches.filter(({ writer }) => writer === WRITER_KIND_CALLER) : scope.touches, reports, emission: scope.emission,
    verbResult: scope.verbResult,
  };
}
