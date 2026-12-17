import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import {
  OPERATION_KIND_ARRAY,
  OPERATION_KIND_LOAD,
  OPERATION_KIND_RESET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import type {
  OperationInput,
  OperationServices,
} from '../../../../structures/contract/types/calculator';
import type { MountServices } from '../../../../structures/contract/types/graphInput';
import type { OperationOutcome } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { copyLoadData } from '../../../../structures/state/utils/values/copyLoadData';
import { collectOutcome } from '../../collect';
import { OPERATION_INPUT_TARGET_KEY } from '../../constants/operationScope';
import { toOccurrenceRef } from '../../utils/lifetimes/toOccurrenceRef';
import { allocateState } from './allocateState';
import { readTarget } from './readTarget';
import { collectDepartureCallbacks } from './resolvers/collectDepartureCallbacks';
import { restoreRecursiveCheckpoint } from './restoreRecursiveCheckpoint';
import { runOperation } from './runOperation';

/**
 * Run one operation over the engine's form and collect its outcome. The first operation allocates the form with the
 * runtime's current context and the configured load data; a first load mounts through `mountState` instead.
 * @param engineState - The engine state; its `state`, context and lifetimes change.
 * @param services - The mount's initial context and load data, read by the first operation only.
 * @param operation - The caller's operation.
 * @param operationServices - The services of this call, with the departure resolvers it may invoke.
 * @returns The settled outcome, or a refusal when the target is no longer a live lifetime.
 * @throws Error when the first operation is a reset, which needs a form state; nothing changes.
 */
export function operate(
  engineState: EngineState,
  services: MountServices,
  operation: OperationInput,
  operationServices: OperationServices,
): OperationOutcome {
  // A reset needs a form state: as the reference interpreter, a reset before any operation throws and changes nothing
  // (the class of the `unsupported` refusal; the engine declares no class for a caller's contract break).
  if (operation.kind === OPERATION_KIND_RESET && !engineState.state?.operation)
    throw new Error('reset: no form state');
  // A first operation allocates the form with the runtime's current context and configured load data (product
  // attachRecordSettlement.ts:20-22); a first load mounts through `mountState`, any other kind allocates here.
  if (!engineState.state) {
    engineState.context = services.readContext
      ? services.readContext()
      : services.context;
    if (operation.kind !== OPERATION_KIND_LOAD) {
      engineState.state = allocateState(
        engineState.compiled.graph,
        { [$.Context]: engineState.context },
        undefined,
        engineState.guard,
      );
      engineState.state.loadData = copyLoadData(services.initialData);
    }
  }
  if (engineState.state?.firstSolveCheckpoint) restoreRecursiveCheckpoint(engineState);
  const target =
    OPERATION_INPUT_TARGET_KEY in operation
      ? readTarget(engineState, operation.target, operation.kind === OPERATION_KIND_ARRAY)
      : -1;
  if (OPERATION_INPUT_TARGET_KEY in operation && target < 0)
    return {
      kind: 'refused',
      ref: toOccurrenceRef(
        typeof operation.target === 'number' ? operation.target : 0,
      ),
      path: $.Root,
    };
  const state = engineState.state;
  if (state && operationServices.resolvers.length)
    state.departureCallbacks = collectDepartureCallbacks(
      engineState,
      state,
      operationServices.resolvers,
    );
  let scope;
  try {
    scope = runOperation(engineState, operation, operationServices, target);
  } finally {
    if (state) state.departureCallbacks = undefined;
  }
  const outcome = collectOutcome(engineState, engineState.state!, scope);
  if (engineState.state!.previousOriginals)
    engineState.state!.previousOriginals = undefined;
  engineState.state!.injections = undefined;
  return outcome;
}
