import {
  ARRAY_METHOD_INSERT,
  ARRAY_METHOD_PUSH,
  ARRAY_METHOD_REMOVE,
  ARRAY_METHOD_UPDATE,
} from '@/schema-form/core/engine/foundations/constants/arrayMethod';

import type { OperationInput } from '../../../../../structures/contract/types/calculator';
import type { Touch } from '../../../../../structures/contract/types/operationOutcome';
import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { State } from '../../../../../structures/state/types/state';
import type { VerbEffect } from '../../types/verbEffect';
import { readExtent } from '../../../../../structures/state/utils/readings/readExtent';
import { findLayoutTwin } from '../../../../../structures/state/utils/selections/findLayoutTwin';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';
import { readSegments } from '../../../utils/lifetimes/readSegments';
import { insertVerbItem } from './insertVerbItem';
import { removeVerbItems } from './removeVerbItems';
import { updateVerbItem } from './updateVerbItem';

/**
 * Run one array verb at a live array (contract `OperationInput` kind `array`, `ArrayVerb`). Precondition: the
 * target's kinds include `array`; the entry refuses any other target with `ARRAY_METHOD_ON_NON_ARRAY` before `operate`
 * (`canEditItems`), so this only asserts it. A target that takes an object too and shows no list has no row: `insertItem`
 * turns it to a list, and the verbs that need a row leave it as it is. Where conditions choose among fields of several kinds, the
 * list is another field of the address, which the insertion makes the one that shows.
 * @param engineState - The engine state.
 * @param state - The core state.
 * @param input - The verb.
 * @param target - The live target occurrence.
 * @param touches - Gains the caller's touches.
 * @returns What the verb did.
 * @throws Error when the target is not an array field (an internal error: the entry's check was skipped).
 */
export function runArrayVerb(engineState: EngineState, state: State, input: Extract<OperationInput, { kind: 'array' }>, target: number,
  touches: Touch[]): VerbEffect {
  const list = findListTarget(state, target);
  if (list < 0)
    throw new Error('internal: an array verb at a field whose kinds exclude array');
  const { verb } = input;
  const segments = readSegments(engineState, state, list);
  if (verb.kind === ARRAY_METHOD_PUSH) return insertVerbItem(engineState, state, list, readExtent(state, list), verb.value, segments, touches);
  if (verb.kind === ARRAY_METHOD_INSERT) return insertVerbItem(engineState, state, list, verb.index, verb.value, segments, touches);
  if (verb.kind === ARRAY_METHOD_UPDATE) return updateVerbItem(state, list, verb.index, verb.value, segments, touches);
  return removeVerbItems(engineState, state, list, verb.kind, verb.kind === ARRAY_METHOD_REMOVE ? verb.index : -1, segments, touches);
}

/** Find the field that has the rows: the target itself, or the list among the fields the value of its address chooses from. */
function findListTarget(state: State, target: number): number {
  if (state.kind[target] === ARRAY) return target;
  if (state.template[target].sourceRoutes?.get(state.local[target])?.isMixed)
    return target;
  return readSelection(state, target)?.byValue
    ? findLayoutTwin(state, target, ARRAY)
    : -1;
}
