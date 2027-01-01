import {
  MISFIT_ORIGIN_WRITE,
  OPERATION_REPORT_TYPE_CONFLICT,
  SOURCE_ATTRIBUTION_ADDRESSED,
  SOURCE_ATTRIBUTION_AUTOMATIC,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { OccurrenceRef, Reading } from '../../../../structures/contract/types/calculator';
import type { MisfitNotice, SettledOutcome, SourceChange } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import type { PlacedReport } from '../../../../structures/state/types/operationReports';
import type { OperationScope } from '../../../../structures/state/types/operationScope';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import { ENTERING_KIND_ARRIVAL } from '../../constants/operationScope';
import { buildReading } from './buildReading';
import { composeSettledOutcome } from './collectOutcome/composeSettledOutcome';
import { indexFormerFields } from './collectOutcome/indexFormerFields';
import { orderGateReports } from './collectOutcome/orderGateReports';
import { collectInactiveChanges } from './inactive/collectInactiveChanges';
import { isDefaultFill } from './isDefaultFill';
import { isSameReading } from './isSameReading';
import { isWithin } from '../../../../structures/state/utils/address/isWithin';
import { readFacts } from '../../utils/lifetimes/readFacts';
import { readSelection } from '../../../../structures/state/utils/selections/readSelection';
import { endLifetime } from '../../utils/lifetimes/endLifetime';
import { readRef } from '../../utils/lifetimes/readRef';
import { toOccurrenceRef } from '../../utils/lifetimes/toOccurrenceRef';
import { coversInjectionSource } from './collectOutcome/coversInjectionSource';
import { isWrittenAddress } from './collectOutcome/isWrittenAddress';

/**
 * Produce the settled outcome of one operation from what it changed (contract `SettledOutcome`): the
 * readings of the lifetimes that ended are dropped; each candidate's reading is rebuilt; a lifetime with no earlier
 * reading began (a mount lists every live field as arriving, a whole load lists the continuing ones as reloading); a
 * continuing lifetime is listed as changed when a member other than its address differs (the identity promise of contract `Reading`; a move alone
 * is a relocation); `sourceChanges` compares the source and extras with the last published ones by identity and
 * attributes a change to an automatic write at or above the address, else to the operation's target or the item it
 * writes, else to a selected formula; a misfit reading is noticed when it was not misfit before or lies in the load scope, its origin `write` when the caller wrote its address
 * (`isWrittenAddress`: a touch there or a whole touch above); a default a field could not read is noticed as well; a type conflict is
 * reported when the field had none before, under whichever type of node; a lifetime that began for a field of an ended one
 * is listed as its continuation (`indexFormerFields`); the lists are then put in the outcome's shape. Cost follows
 * the candidates, not the form. Stores the new readings in the state.
 * @param engineState - The engine state; its readings are replaced for the candidates and dropped for the departures.
 * @param state - The core state after the operation.
 * @param scope - What the operation did.
 * @returns The settled outcome, its lists in new-layout order.
 */
export function collectOutcome(engineState: EngineState, state: State, scope: OperationScope): SettledOutcome {
  const inactiveChanges = collectInactiveChanges(engineState, state, scope);
  // Where nothing ended no field goes on, and a load asks nothing for its fields.
  const readFormer = scope.departures.length ? indexFormerFields(engineState, state, scope.departures) : undefined;
  for (const { ref } of scope.departures) endLifetime(engineState, ref);
  let conflicts: PlacedReport[] | undefined;
  let continuations: SettledOutcome['continuations'][number][] | undefined;
  let entering: OccurrenceRef[] | undefined;
  let arrivals: OccurrenceRef[] | undefined;
  let readingChanges: OccurrenceRef[] | undefined;
  let sourceChanges: SourceChange[] | undefined;
  let misfitNotices: MisfitNotice[] | undefined;
  for (const id of scope.candidates) {
    if (!state.live[id]) continue;
    const ref = toOccurrenceRef(readRef(engineState, state, id));
    const previous = scope.entering === ENTERING_KIND_ARRIVAL ? undefined : engineState.readings.get(ref);
    const reading = buildReading(engineState, state, id, ref);
    engineState.readings.set(ref, reading);
    const former = previous ? undefined : readFormer?.(id);
    if (former) (continuations ??= []).push({ ref, previousRef: former.ref });
    if (reading.hasTypeConflict && !(previous ?? former)?.hasTypeConflict)
      (conflicts ??= []).push({ id, report: { kind: OPERATION_REPORT_TYPE_CONFLICT, ref, schemaPath: reading.conflict?.schemaPath } });
    if (previous) {
      if (scope.entering) (entering ??= []).push(ref);
      // A distinct reading at the same address already failed the full identity check in buildReading.
      if (previous !== reading && (previous.segments === reading.segments || !isSameReading(previous, reading)))
        (readingChanges ??= []).push(ref);
    } else if (scope.entering === ENTERING_KIND_ARRIVAL) (entering ??= []).push(ref);
    else (arrivals ??= []).push(ref);
    if (!Object.is(previous?.source, reading.source) || previous?.extras !== reading.extras)
      (sourceChanges ??= []).push(attributeSource(engineState, state, id, scope, ref, reading.segments));
    if (state.work.refusedDefaults.has(id))
      (misfitNotices ??= []).push({ ref, origin: 'fill', refused: { value: state.work.refusedDefaults.get(id) } });
    const isInScope = scope.loadScope >= 0 && isWithin(state, id, scope.loadScope);
    if (reading.isMisfit && (!previous?.isMisfit || isInScope))
      (misfitNotices ??= []).push({ ref, origin: readMisfitOrigin(state, id, scope, isInScope, reading.segments) });
  }
  return composeSettledOutcome(scope, entering, arrivals, continuations, readingChanges, sourceChanges, misfitNotices, inactiveChanges,
    scope.reports || conflicts ? orderGateReports(engineState, state, scope.reports, conflicts) : EMPTY_LIST);
}

function attributeSource(engineState: EngineState, state: State, id: number, scope: OperationScope, ref: OccurrenceRef, segments: Reading['segments']): SourceChange {
  const touchPaths = state.injections?.touchPaths;
  if (touchPaths && coversInjectionSource(touchPaths, segments)) return { ref, attribution: SOURCE_ATTRIBUTION_AUTOMATIC };
  if (isDefaultFill(state, id)) return { ref, attribution: SOURCE_ATTRIBUTION_AUTOMATIC };
  if (id === scope.target || scope.addressed.includes(id)) return { ref, attribution: SOURCE_ATTRIBUTION_ADDRESSED };
  const { isDerived } = readSelection(state, id) ?? readFacts(engineState, state, id);
  return isDerived ? { ref, attribution: SOURCE_ATTRIBUTION_AUTOMATIC } : { ref };
}

function readMisfitOrigin(state: State, id: number, scope: OperationScope, inScope: boolean, segments: Reading['segments']): MisfitNotice['origin'] {
  if (isDefaultFill(state, id)) return 'fill';
  if (inScope) return 'load';
  return isWrittenAddress(scope.touches, segments) ? MISFIT_ORIGIN_WRITE : 'gate';
}
