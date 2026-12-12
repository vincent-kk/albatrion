import type { SettledOutcome } from '../../../../../../types/engineContract/operationOutcome';
import type { EngineState } from '../../../../../types/engineState';
import type { Form } from '../../../../../types/form';
import { readOriginal } from '../../../../../utils/readings/readOriginal';
import { toOccurrenceRef } from '../toOccurrenceRef';
import { listPreviousSubtree } from './listPreviousSubtree';

/**
 * List a lifetime that ends and every lifetime below it, parent before child in previous-layout order, each with the
 * load original at the address it holds now (read before the operation moves any item, `retirePublishedChild.ts:12`).
 * @param state - The engine state; reads the readings of the last boundary and the occurrence of each ref.
 * @param form - The core state before the operation.
 * @param ref - The ending lifetime.
 * @param departures - Gains the entries.
 * @returns `departures`.
 */
export function listDepartures(state: EngineState, form: Form, ref: number, departures: SettledOutcome['departures'][number][]): SettledOutcome['departures'][number][] {
  for (const each of listPreviousSubtree(state, ref, [])) departures.push({ ref: toOccurrenceRef(each), original: readOriginal(form, state.idOf[each]) });
  return departures;
}
