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
 * Run one array verb at a live array (MODEL 86; contract `OperationInput` kind `array`, `ArrayVerb`). Precondition: the
 * target's kinds include `array`; the entry refuses any other target with `ARRAY_METHOD_ON_NON_ARRAY` before `operate`
 * (`settleFieldNodeItems.ts:25-30`), so this only asserts it.
 * @param engineState - The engine state.
 * @param state - The core state.
 * @param input - The verb.
 * @param array - The live target occurrence.
 * @param manual - Whether automatic writes are held off by the form option.
 * @param touches - Gains the caller's touches.
 * @param candidates - Gains the new and the moved occurrences.
 * @returns What the verb did.
 * @throws Error when the target is not an array field (an internal error: the entry's check was skipped).
 */
export function runArrayVerb(engineState: EngineState, state: State, input: Extract<OperationInput, { kind: 'array' }>, array: number, manual: boolean,
  touches: Touch[], candidates: number[]): VerbEffect {
  if (state.kind[array] !== ARRAY) throw new Error('internal: an array verb at a field whose kinds exclude array');
  const { verb } = input;
  const segments = readSegments(engineState, state, array);
  if (verb.kind === ARRAY_METHOD_PUSH) return insertVerbItem(engineState, state, array, readExtent(state, array), verb.value, segments, touches, candidates);
  if (verb.kind === ARRAY_METHOD_INSERT) return insertVerbItem(engineState, state, array, verb.index, verb.value, segments, touches, candidates);
  if (verb.kind === ARRAY_METHOD_UPDATE) return updateVerbItem(engineState, state, array, verb.index, verb.value, manual, segments, touches, candidates);
  return removeVerbItems(engineState, state, array, verb.kind, verb.kind === ARRAY_METHOD_REMOVE ? verb.index : -1, segments, touches, candidates);
}
