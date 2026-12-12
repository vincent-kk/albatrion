import type { OperationInput } from '../../../../../types/engineContract/formEngine';
import type { Report, Touch } from '../../../../../types/engineContract/operationOutcome';
import { merge, write } from '../../../../operation';
import type { EngineState } from '../../../../types/engineState';
import type { Form } from '../../../../types/form';
import type { OperationScope } from '../../../../types/operationScope';
import { collectSource } from '../../../../utils/readings/collectSource';
import { formatPath } from './formatPath';
import { readSegments } from './lifetimes/readSegments';
import { pushCallerTouches } from './touches/pushCallerTouches';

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
 * @param reports - The operation's reports; gains a refusal.
 * @param touches - The operation's touches; gains the caller's touches.
 * @returns The emission of an input-origin write or update, else undefined.
 */
export function writeTarget(state: EngineState, form: Form, input: Extract<OperationInput, { kind: 'write' | 'update' }>, target: number, manual: boolean,
  reports: Report[], touches: Touch[]): OperationScope['emission'] {
  const value = input.kind === 'update' ? input.update(form.published[target]) : input.value;
  let written = value;
  if (input.mode === 'merge') written = merge(form, target, value, manual);
  else write(form, target, value, manual);
  const segments = readSegments(state, form, target);
  if (form.refusedInput) reports.push({ kind: 'valueRefused', path: formatPath(segments) });
  else pushCallerTouches(touches, segments, written, input.mode === 'merge');
  if (input.origin !== 'input') return undefined;
  return { value: input.mode === 'merge' ? collectSource(form, target) : value };
}
