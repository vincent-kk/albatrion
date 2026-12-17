import {
  OPERATION_KIND_UPDATE,
  WRITE_MODE_MERGE,
  WRITE_ORIGIN_INPUT,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import {
  OPERATION_REPORT_VALUE_REFUSED,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { OperationInput } from '../../../../structures/contract/types/formEngine';
import type { Touch } from '../../../../structures/contract/types/operationOutcome';
import { merge } from './inputs/merge';
import { write } from './inputs/write';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { Form } from '../../../../structures/state/types/form';
import type { OperationScope } from '../../../../structures/state/types/operationScope';
import { collectSource } from '../../../../structures/state/utils/readings/collectSource';
import { formatPath } from '../../utils/lifetimes/formatPath';
import { readSegments } from '../../utils/lifetimes/readSegments';
import { pushCallerTouches } from '../../utils/touches/pushCallerTouches';

/**
 * Run a caller's write or update of one field (MODEL 63, 65, 278, 337): an updater receives the published value; a
 * merge writes the keys it names, a replace the whole value. A refused cyclic input reports at the target and touches
 * nothing; otherwise the caller touches exactly what it wrote (`pushCallerTouches`), a merge's keys taken from the
 * copy `merge` made on entry, so the caller's value is read once. An input-origin write or update shows its value (an update's
 * value is its result; contract `OperationInput`, the `origin` of `update`), a merge its merged source.
 * @param state - The engine state.
 * @param form - The core state.
 * @param input - A write or an update.
 * @param target - The live target occurrence.
 * @param manual - Whether automatic writes are held off.
 * @param touches - The operation's touches; gains the caller's touches.
 * @returns The emission of an input-origin write or update, else undefined.
 */
export function writeTarget(state: EngineState, form: Form, input: Extract<OperationInput, { kind: 'write' | 'update' }>, target: number, manual: boolean,
  touches: Touch[]): OperationScope['emission'] {
  const value = input.kind === OPERATION_KIND_UPDATE ? input.update(form.published[target]) : input.value;
  let written = value;
  if (input.mode === WRITE_MODE_MERGE) written = merge(form, target, value, manual);
  else write(form, target, value, manual);
  const segments = readSegments(state, form, target);
  if (form.refusedInput) (form.inputReports ??= []).push({ kind: OPERATION_REPORT_VALUE_REFUSED, path: formatPath(segments) });
  else pushCallerTouches(touches, segments, written, input.mode === WRITE_MODE_MERGE);
  if (input.origin !== WRITE_ORIGIN_INPUT) return undefined;
  return { value: input.mode === WRITE_MODE_MERGE ? collectSource(form, target) : value };
}
