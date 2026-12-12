import type { SettledOutcome } from '../../../../../../types/engineContract/operationOutcome';
import type { EngineState } from '../../../../../types/engineState';
import type { Form } from '../../../../../types/form';
import { toOccurrenceRef } from '../toOccurrenceRef';
import { listPreviousSubtree } from './listPreviousSubtree';
import { readRef } from './readRef';

/**
 * List the lifetimes an insertion or a removal moves (MODEL 86: survivors move with their sources; positions change,
 * refs never do): every given item and every lifetime below it, with the address its last reading shows. Read before
 * the operation; each moved occurrence also becomes a candidate, so its reading takes the new address.
 * @param state - The engine state; reads the readings of the last boundary.
 * @param form - The core state before the operation.
 * @param items - The item roots after the edited position, in position order.
 * @param candidates - Gains the moved occurrences.
 * @returns The relocations.
 */
export function listRelocations(state: EngineState, form: Form, items: readonly number[], candidates: number[]): SettledOutcome['relocations'][number][] {
  const relocations: SettledOutcome['relocations'][number][] = [];
  for (const item of items) for (const ref of listPreviousSubtree(state, readRef(state, form, item), [])) {
    relocations.push({ ref: toOccurrenceRef(ref), previousSegments: state.readings[ref]!.segments });
    candidates.push(state.idOf[ref]);
  }
  return relocations;
}
