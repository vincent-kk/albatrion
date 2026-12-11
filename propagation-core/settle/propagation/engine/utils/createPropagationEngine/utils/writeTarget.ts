import type { OperationInput } from '../../../../../types/engineContract/formEngine';
import type { Report, Touch } from '../../../../../types/engineContract/operationOutcome';
import { merge, write } from '../../../../operation';
import type { EngineState } from '../../../../types/engineState';
import type { Form } from '../../../../types/form';
import type { OperationScope } from '../../../../types/operationScope';
import { collectSource } from '../../../../utils/readings/collectSource';
import { formatPath } from './formatPath';

/**
 * Run a caller's write or update of one field (MODEL 63, 65, 278, 337): an updater receives the published value; a
 * merge writes the keys it names, a replace the whole value. A refused cyclic input reports at the target and touches
 * nothing; otherwise the target is touched by the caller. An input-origin write shows its value, a merge its merged
 * source.
 * @param state - The engine state.
 * @param form - The core state.
 * @param input - A write or an update.
 * @param target - The live target occurrence.
 * @param manual - Whether automatic writes are held off.
 * @param reports - The operation's reports; gains a refusal.
 * @param touches - The operation's touches; gains the caller's touch.
 * @returns The emission of an input-origin write, else undefined.
 */
export function writeTarget(state: EngineState, form: Form, input: Extract<OperationInput, { kind: 'write' | 'update' }>, target: number, manual: boolean,
  reports: Report[], touches: Touch[]): OperationScope['emission'] {
  const value = input.kind === 'update' ? input.update(form.published[target]) : input.value;
  if (input.mode === 'merge') merge(form, target, value, manual);
  else write(form, target, value, manual);
  const { segments } = state.compiled.fields[target];
  if (form.refusedInput) reports.push({ kind: 'valueRefused', path: formatPath(segments) });
  else touches.push({ segments, isWhole: input.mode === 'replace', writer: 'caller' });
  if (input.kind !== 'write' || input.origin !== 'input') return undefined;
  return { value: input.mode === 'merge' ? collectSource(form, target) : value };
}
