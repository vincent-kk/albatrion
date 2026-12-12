import type { OperationInput } from '../../../../../../types/engineContract/formEngine';
import type { Report, Touch } from '../../../../../../types/engineContract/operationOutcome';
import { ARRAY } from '../../../../../constants/occurrenceKinds';
import type { EngineState } from '../../../../../types/engineState';
import type { Form } from '../../../../../types/form';
import type { VerbEffect } from '../../../../../types/verbEffect';
import { readExtent } from '../../../../../utils/readings/readExtent';
import { readSegments } from '../lifetimes/readSegments';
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
 * @param reports - Gains a `valueRefused` report for a cyclic pushed, inserted or updated value.
 * @param candidates - Gains the new and the moved occurrences.
 * @returns What the verb did.
 * @throws Error when the target is not an array field (an internal error: the entry's check was skipped).
 */
export function runArrayVerb(state: EngineState, form: Form, input: Extract<OperationInput, { kind: 'array' }>, array: number, manual: boolean,
  touches: Touch[], reports: Report[], candidates: number[]): VerbEffect {
  if (form.kind[array] !== ARRAY) throw new Error('internal: an array verb at a field whose kinds exclude array');
  const { verb } = input;
  const segments = readSegments(state, form, array);
  if (verb.kind === 'push') return insertVerbItem(state, form, array, readExtent(form, array), verb.value, segments, touches, reports, candidates);
  if (verb.kind === 'insert') return insertVerbItem(state, form, array, verb.index, verb.value, segments, touches, reports, candidates);
  if (verb.kind === 'update') return updateVerbItem(state, form, array, verb.index, verb.value, manual, segments, touches, reports, candidates);
  return removeVerbItems(state, form, array, verb.kind, verb.kind === 'remove' ? verb.index : -1, segments, touches, candidates);
}
