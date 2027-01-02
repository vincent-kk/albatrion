import {
  OPERATION_KIND_UPDATE,
  OPERATION_KIND_WRITE,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import type { OperationInput } from '../../../../structures/contract/types/calculator';
import type { AppliedInput } from '../../../../structures/state/types/appliedInput';
import type { EngineState } from '../../../../structures/state/types/engineState';

/**
 * Turn an update into the write of its result, so the updater runs once whatever becomes of the input.
 * @param engineState - The engine state; an updater receives the target's published value.
 * @param operation - The caller's operation.
 * @param target - The live target occurrence of an update.
 * @returns The operation itself unless it is an update.
 */
export function readAppliedInput(
  engineState: EngineState,
  operation: OperationInput,
  target: number,
): AppliedInput {
  if (operation.kind !== OPERATION_KIND_UPDATE) return operation;
  const { target: address, mode, origin } = operation;
  return {
    kind: OPERATION_KIND_WRITE,
    target: address,
    mode,
    origin,
    value: operation.update(engineState.state!.published[target]),
  };
}
