import {
  MISFIT_ORIGIN_WRITE,
  OPERATION_REPORT_TYPE_CONFLICT,
  SOURCE_ATTRIBUTION_ADDRESSED,
  SOURCE_ATTRIBUTION_AUTOMATIC,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { OccurrenceRef, Reading } from '../../../../structures/contract/types/formEngine';
import type { MisfitNotice, Report, SettledOutcome, SourceChange } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { Form } from '../../../../structures/state/types/form';
import type { OperationScope } from '../../../../structures/state/types/operationScope';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import { ENTERING_KIND_ARRIVAL } from '../../constants/operationScope';
import { buildReading } from './buildReading';
import { composeSettledOutcome } from './collectOutcome/composeSettledOutcome';
import { orderGateReports } from './collectOutcome/orderGateReports';
import { collectInactiveChanges } from './inactive/collectInactiveChanges';
import { isDefaultFill } from './isDefaultFill';
import { isSameReading } from './isSameReading';
import { isWithin } from '../../../../structures/state/utils/address/isWithin';
import { readFacts } from '../../utils/lifetimes/readFacts';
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
 * (`isWrittenAddress`: a touch there or a whole touch above); the lists are then put in the outcome's shape. Cost follows
 * the candidates, not the form. Stores the new readings in the state.
 * @param state - The engine state; its readings are replaced for the candidates and dropped for the departures.
 * @param form - The core state after the operation.
 * @param scope - What the operation did.
 * @returns The settled outcome, its lists in new-layout order.
 */
export function collectOutcome(state: EngineState, form: Form, scope: OperationScope): SettledOutcome {
  const inactiveChanges = state.inactive ? collectInactiveChanges(state, form, scope) : EMPTY_LIST;
  for (const { ref } of scope.departures) {
    state.readings[ref] = undefined;
    state.sourcePairs[ref] = undefined;
    state.assembled[ref] = undefined;
    state.staleSources.delete(ref);
    state.interactions.delete(ref);
  }
  let conflicts: Extract<Report, { kind: 'typeConflict' }>[] | undefined;
  let entering: OccurrenceRef[] | undefined;
  let arrivals: OccurrenceRef[] | undefined;
  let readingChanges: OccurrenceRef[] | undefined;
  let sourceChanges: SourceChange[] | undefined;
  let misfitNotices: MisfitNotice[] | undefined;
  for (const id of scope.candidates) {
    if (!form.live[id]) continue;
    const ref = toOccurrenceRef(readRef(state, form, id));
    const previous = scope.entering === ENTERING_KIND_ARRIVAL ? undefined : state.readings[ref];
    const reading = buildReading(state, form, id, ref);
    state.readings[ref] = reading;
    if (reading.hasTypeConflict) (conflicts ??= []).push({
      kind: OPERATION_REPORT_TYPE_CONFLICT, ref, schemaPath: reading.conflict?.schemaPath, isNew: !previous?.hasTypeConflict,
    });
    if (previous) {
      if (scope.entering) (entering ??= []).push(ref);
      // A distinct reading at the same address already failed the full identity check in buildReading.
      if (previous !== reading && (previous.segments === reading.segments || !isSameReading(previous, reading)))
        (readingChanges ??= []).push(ref);
    } else if (scope.entering === ENTERING_KIND_ARRIVAL) (entering ??= []).push(ref);
    else (arrivals ??= []).push(ref);
    if (!Object.is(previous?.source, reading.source) || previous?.extras !== reading.extras)
      (sourceChanges ??= []).push(attributeSource(state, form, id, scope, ref, reading.segments));
    const inScope = scope.loadScope >= 0 && isWithin(form, id, scope.loadScope);
    if (reading.isMisfit && (!previous?.isMisfit || inScope))
      (misfitNotices ??= []).push({ ref, origin: readMisfitOrigin(form, id, scope, inScope, reading.segments) });
  }
  return composeSettledOutcome(scope, entering, arrivals, readingChanges, sourceChanges, misfitNotices, inactiveChanges,
    orderGateReports(state, scope.reports, conflicts));
}

function attributeSource(state: EngineState, form: Form, id: number, scope: OperationScope, ref: OccurrenceRef, segments: Reading['segments']): SourceChange {
  const touchPaths = form.injections?.touchPaths;
  if (touchPaths && coversInjectionSource(touchPaths, segments)) return { ref, attribution: SOURCE_ATTRIBUTION_AUTOMATIC };
  for (let at = id; at >= 0; at = form.parent[at]) if (isDefaultFill(form, at)) return { ref, attribution: SOURCE_ATTRIBUTION_AUTOMATIC };
  if (id === scope.target || scope.addressed.includes(id)) return { ref, attribution: SOURCE_ATTRIBUTION_ADDRESSED };
  return readFacts(state, form, id).isDerived ? { ref, attribution: SOURCE_ATTRIBUTION_AUTOMATIC } : { ref };
}

function readMisfitOrigin(form: Form, id: number, scope: OperationScope, inScope: boolean, segments: Reading['segments']): MisfitNotice['origin'] {
  const isWritten = isWrittenAddress(scope.touches, segments);
  return isWritten && isDefaultFill(form, id) ? 'fill' : inScope ? 'load' : isWritten ? MISFIT_ORIGIN_WRITE : 'gate';
}
