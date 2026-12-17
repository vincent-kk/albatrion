import {
  ARRAY_METHOD_INSERT,
  ARRAY_METHOD_PUSH,
  ARRAY_METHOD_REMOVE,
  ARRAY_METHOD_UPDATE,
} from '@/schema-form/core/engine/foundations/constants/arrayMethod';

import type { OperationInput } from '../../../../../structures/contract/types/formEngine';
import type { Touch } from '../../../../../structures/contract/types/operationOutcome';
import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { EngineState } from '../../../../../structures/state/types/engineState';
import type { Form } from '../../../../../structures/state/types/form';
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
 * @param state - The engine state.
 * @param form - The core state.
 * @param input - The verb.
 * @param array - The live target occurrence.
 * @param manual - Whether automatic writes are held off by the form option.
 * @param touches - Gains the caller's touches.
 * @param candidates - Gains the new and the moved occurrences.
 * @returns What the verb did.
 * @throws Error when the target is not an array field (an internal error: the entry's check was skipped).
 */
export function runArrayVerb(state: EngineState, form: Form, input: Extract<OperationInput, { kind: 'array' }>, array: number, manual: boolean,
  touches: Touch[], candidates: number[]): VerbEffect {
  if (form.kind[array] !== ARRAY) throw new Error('internal: an array verb at a field whose kinds exclude array');
  const { verb } = input;
  const segments = readSegments(state, form, array);
  if (verb.kind === ARRAY_METHOD_PUSH) return insertVerbItem(state, form, array, readExtent(form, array), verb.value, segments, touches, candidates);
  if (verb.kind === ARRAY_METHOD_INSERT) return insertVerbItem(state, form, array, verb.index, verb.value, segments, touches, candidates);
  if (verb.kind === ARRAY_METHOD_UPDATE) return updateVerbItem(state, form, array, verb.index, verb.value, manual, segments, touches, candidates);
  return removeVerbItems(state, form, array, verb.kind, verb.kind === ARRAY_METHOD_REMOVE ? verb.index : -1, segments, touches, candidates);
}
