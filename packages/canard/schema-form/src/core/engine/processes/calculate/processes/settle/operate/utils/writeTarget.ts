import {
  WRITE_MODE_MERGE,
  WRITE_ORIGIN_INPUT,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import {
  OPERATION_REPORT_VALUE_REFUSED,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/outcome';

import type { Touch } from '../../../../structures/contract/types/operationOutcome';
import { merge } from './inputs/merge';
import { write } from './inputs/write';
import type { AppliedInput } from '../../../../structures/state/types/appliedInput';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import type { OperationScope } from '../../../../structures/state/types/operationScope';
import { collectSource } from '../../../../structures/state/utils/readings/collectSource';
import { formatPath } from '../../../../structures/state/utils/address/formatPath';
import { readSegments } from '../../utils/lifetimes/readSegments';
import { pushCallerTouches } from '../../utils/touches/pushCallerTouches';

/**
 * Run a caller's write of one field: a merge writes the keys it names, a replace the whole value. A refused cyclic input reports at the target and touches
 * nothing; otherwise the caller touches exactly what it wrote (`pushCallerTouches`), a merge's keys taken from the
 * copy `merge` made on entry, so the caller's value is read once, and before its operation begins. An input-origin write shows its value, a merge its merged source.
 * @param engineState - The engine state.
 * @param state - The core state.
 * @param input - The write.
 * @param target - The live target occurrence.
 * @param touches - The operation's touches; gains the caller's touches.
 * @returns The emission of an input-origin write, else undefined.
 */
export function writeTarget(engineState: EngineState, state: State, input: Extract<AppliedInput, { kind: 'write' }>, target: number,
  touches: Touch[]): OperationScope['emission'] {
  const { value } = input;
  const segments = readSegments(engineState, state, target);
  if (input.mode === WRITE_MODE_MERGE)
    merge(state, target, value, (copied) =>
      pushCallerTouches(touches, segments, copied, true),
    );
  else {
    write(state, target, value);
    if (!state.hasRefusedInput) pushCallerTouches(touches, segments, value, false);
  }
  if (state.hasRefusedInput) (state.inputReports ??= []).push({ kind: OPERATION_REPORT_VALUE_REFUSED, path: formatPath(segments) });
  if (input.origin !== WRITE_ORIGIN_INPUT) return undefined;
  return { value: input.mode === WRITE_MODE_MERGE ? collectSource(state, target) : value };
}
