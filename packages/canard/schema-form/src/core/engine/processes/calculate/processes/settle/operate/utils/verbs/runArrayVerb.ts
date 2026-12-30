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
import { readSegments } from '../../../utils/lifetimes/readSegments';
import { insertVerbItem } from './insertVerbItem';
import { removeVerbItems } from './removeVerbItems';
import { updateVerbItem } from './updateVerbItem';

/**
 * Run one array verb at a live array (contract `OperationInput` kind `array`, `ArrayVerb`). Precondition: the
 * target's kinds include `array`; the entry refuses any other target with `ARRAY_METHOD_ON_NON_ARRAY` before `operate`
 * (`canEditItems`), so this only asserts it. A target that takes an object too and shows no list has no row: `insertItem`
 * turns it to a list, and the verbs that need a row leave it as it is.
 * @param engineState - The engine state.
 * @param state - The core state.
 * @param input - The verb.
 * @param array - The live target occurrence.
 * @param touches - Gains the caller's touches.
 * @returns What the verb did.
 * @throws Error when the target is not an array field (an internal error: the entry's check was skipped).
 */
export function runArrayVerb(engineState: EngineState, state: State, input: Extract<OperationInput, { kind: 'array' }>, array: number,
  touches: Touch[]): VerbEffect {
  if (state.kind[array] !== ARRAY && !state.template[array].sourceRoutes?.get(state.local[array])?.isMixed)
    throw new Error('internal: an array verb at a field whose kinds exclude array');
  const { verb } = input;
  const segments = readSegments(engineState, state, array);
  if (verb.kind === ARRAY_METHOD_PUSH) return insertVerbItem(engineState, state, array, readExtent(state, array), verb.value, segments, touches);
  if (verb.kind === ARRAY_METHOD_INSERT) return insertVerbItem(engineState, state, array, verb.index, verb.value, segments, touches);
  if (verb.kind === ARRAY_METHOD_UPDATE) return updateVerbItem(state, array, verb.index, verb.value, segments, touches);
  return removeVerbItems(engineState, state, array, verb.kind, verb.kind === ARRAY_METHOD_REMOVE ? verb.index : -1, segments, touches);
}
