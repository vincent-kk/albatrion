import type { OccurrenceRef, Reading } from '../../../../../types/engineContract/formEngine';
import type { MisfitNotice, SettledOutcome, SourceChange } from '../../../../../types/engineContract/operationOutcome';
import type { EngineState } from '../../../../types/engineState';
import type { Form } from '../../../../types/form';
import type { OperationScope } from '../../../../types/operationScope';
import { buildReading } from './buildReading';
import { composeSettledOutcome } from './collectOutcome/composeSettledOutcome';
import { isDefaultFill } from './isDefaultFill';
import { isSameReading } from './isSameReading';
import { isWithin } from './isWithin';
import { readFacts } from './lifetimes/readFacts';
import { readRef } from './lifetimes/readRef';
import { toOccurrenceRef } from './toOccurrenceRef';
import { isWrittenAddress } from './touches/isWrittenAddress';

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
  for (const { ref } of scope.departures) {
    state.readings[ref] = undefined;
    state.sourcePairs[ref] = undefined;
    state.assembled[ref] = undefined;
    state.staleSources.delete(ref);
    state.interactions.delete(ref);
  }
  const entering: OccurrenceRef[] = [];
  const arrivals: OccurrenceRef[] = [];
  const readingChanges: OccurrenceRef[] = [];
  const sourceChanges: SourceChange[] = [];
  const misfitNotices: MisfitNotice[] = [];
  for (const id of scope.candidates) {
    if (!form.live[id]) continue;
    const ref = toOccurrenceRef(readRef(state, form, id));
    const previous = scope.entering === 'arrival' ? undefined : state.readings[ref];
    const reading = buildReading(state, form, id, ref);
    state.readings[ref] = reading;
    if (scope.entering && (previous || scope.entering === 'arrival')) entering.push(ref);
    else if (!previous) arrivals.push(ref);
    if (previous && previous !== reading && !isSameReading(previous, reading)) readingChanges.push(ref);
    if (!Object.is(previous?.source, reading.source) || previous?.extras !== reading.extras) sourceChanges.push(attributeSource(state, form, id, scope, ref));
    const inScope = scope.loadScope >= 0 && isWithin(form, id, scope.loadScope);
    if (reading.isMisfit && (!previous?.isMisfit || inScope)) misfitNotices.push({ ref, origin: readMisfitOrigin(form, id, scope, inScope, reading.segments) });
  }
  return composeSettledOutcome(scope, entering, arrivals, readingChanges, sourceChanges, misfitNotices);
}

function attributeSource(state: EngineState, form: Form, id: number, scope: OperationScope, ref: OccurrenceRef): SourceChange {
  for (let at = id; at >= 0; at = form.parent[at]) if (isDefaultFill(form, at)) return { ref, attribution: 'automatic' };
  if (id === scope.target || scope.addressed.includes(id)) return { ref, attribution: 'addressed' };
  return readFacts(state, form, id).isDerived ? { ref, attribution: 'automatic' } : { ref };
}

function readMisfitOrigin(form: Form, id: number, scope: OperationScope, inScope: boolean, segments: Reading['segments']): MisfitNotice['origin'] {
  const isWritten = isWrittenAddress(scope.touches, segments);
  return isWritten && isDefaultFill(form, id) ? 'fill' : inScope ? 'load' : isWritten ? 'write' : 'gate';
}
