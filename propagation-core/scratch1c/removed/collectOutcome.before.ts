import type { OccurrenceRef } from '../../../../../types/engineContract/formEngine';
import type { MisfitNotice, SettledOutcome, SourceChange } from '../../../../../types/engineContract/operationOutcome';
import type { EngineState } from '../../../../types/engineState';
import type { Form } from '../../../../types/form';
import type { OperationScope } from '../../../../types/operationScope';
import { buildReading } from './buildReading';
import { isDefaultFill } from './isDefaultFill';
import { isWithin } from './isWithin';
import { toOccurrenceRef } from './toOccurrenceRef';

/**
 * Produce the settled outcome of one operation from what it changed (plan-3 section 4, corrections 7 and 8): each
 * candidate's reading is rebuilt and listed as changed when it is not the previous reading object (correction I1); a
 * mount lists every live field as arriving, a whole load as reloading; `sourceChanges` compares the source and extras
 * with the last published ones by identity and attributes a change to an automatic write at or above the address, else
 * to the operation's target, else to a selected formula; a misfit reading is noticed when it was not misfit before or
 * lies in the load scope. Cost follows the candidates, not the form. Stores the new readings in the state.
 * @param state - The engine state; its readings are replaced for the candidates.
 * @param form - The core state after the operation.
 * @param scope - What the operation did.
 * @returns The settled outcome, its lists in new-layout order.
 */
export function collectOutcome(state: EngineState, form: Form, scope: OperationScope): SettledOutcome {
  const entering: OccurrenceRef[] = [];
  const readingChanges: OccurrenceRef[] = [];
  const sourceChanges: SourceChange[] = [];
  const misfitNotices: MisfitNotice[] = [];
  for (const id of scope.candidates) {
    if (!form.live[id]) continue;
    const ref = toOccurrenceRef(id);
    const previous = scope.entering === 'arrival' ? undefined : state.readings[id];
    const reading = buildReading(state, form, id);
    state.readings[id] = reading;
    if (scope.entering) entering.push(ref);
    if (previous && previous !== reading) readingChanges.push(ref);
    if (!Object.is(previous?.source, reading.source) || previous?.extras !== reading.extras) sourceChanges.push(attributeSource(state, form, id, scope, ref));
    const inScope = scope.loadScope >= 0 && isWithin(form, id, scope.loadScope);
    if (reading.isMisfit && (!previous?.isMisfit || inScope)) misfitNotices.push({ ref, origin: readMisfitOrigin(form, id, scope, inScope) });
  }
  const isNone = !entering.length && !readingChanges.length && !sourceChanges.length && !scope.commits && !scope.interactionResets;
  return {
    kind: 'settled', boundary: isNone ? 'none' : 'final', ...(scope.interactionResets && { interactionResets: scope.interactionResets }),
    departures: [], suspensions: [], arrivals: scope.entering === 'arrival' ? entering : [], resumptions: [],
    reloads: scope.entering === 'reload' ? entering : [], relocations: [], readingChanges, inactiveChanges: [], sourceChanges,
    interactionClears: [], misfitNotices, touches: scope.touches, reports: scope.reports, ...(scope.emission && { emission: scope.emission }),
  };
}

function attributeSource(state: EngineState, form: Form, id: number, scope: OperationScope, ref: OccurrenceRef): SourceChange {
  for (let at = id; at >= 0; at = form.parent[at]) if (isDefaultFill(form, at)) return { ref, attribution: 'automatic' };
  if (id === scope.target) return { ref, attribution: 'addressed' };
  return state.compiled.fields[id].isDerived ? { ref, attribution: 'automatic' } : { ref };
}

function readMisfitOrigin(form: Form, id: number, scope: OperationScope, inScope: boolean): MisfitNotice['origin'] {
  const isWritten = scope.isWrite && id === scope.target;
  return isWritten && isDefaultFill(form, id) ? 'fill' : inScope ? 'load' : isWritten ? 'write' : 'gate';
}
