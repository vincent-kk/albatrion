import {
  OPERATION_KIND_ARRAY,
  OPERATION_KIND_LOAD,
  OPERATION_KIND_RESET,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { OperationInput } from '../../../../structures/contract/types/calculator';
import type { MountServices } from '../../../../structures/contract/types/graphInput';
import type { OperationOutcome } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { readExtent } from '../../../../structures/state/utils/readings/readExtent';
import { copyLoadData } from '../../../../structures/state/utils/values/copyLoadData';
import {
  collectDiscardedReports,
  collectOutcome,
  composeDiscardedOutcome,
} from '../../collect';
import { OPERATION_INPUT_TARGET_KEY } from '../../constants/operationScope';
import { BudgetError } from '../../utils/errors/BudgetError';
import { readSegments } from '../../utils/lifetimes/readSegments';
import { toOccurrenceRef } from '../../utils/lifetimes/toOccurrenceRef';
import { openLayout } from '../../wave';
import { allocateState } from './allocateState';
import { captureInputEntry } from './captureInputEntry';
import { discardInput } from './discardInput';
import { readAppliedInput } from './readAppliedInput';
import { readTarget } from './readTarget';
import { runOperation } from './runOperation';

/**
 * Run one operation over the engine's form and collect its outcome. The first operation allocates the form with the
 * runtime's current context and the configured load data; a first load mounts through `mountState` instead. An input
 * that cannot settle is discarded whole: the form keeps what it held. A limit is told in the outcome, any other error is
 * thrown again.
 * @param engineState - The engine state; its `state`, context and lifetimes change.
 * @param services - The mount's initial context and load data, read by the first operation only.
 * @param operation - The caller's operation.
 * @returns The settled outcome, or a refusal when the target is no longer a live lifetime.
 * @throws Error when the first operation is a reset, which needs a form state; nothing changes.
 */
export function operate(
  engineState: EngineState,
  services: MountServices,
  operation: OperationInput,
): OperationOutcome {
  // A reset needs a form state: a reset before any operation throws and changes nothing
  // (the class of the `unsupported` refusal; the engine declares no class for a caller's contract break).
  if (operation.kind === OPERATION_KIND_RESET && !engineState.state?.operation)
    throw new Error('reset: no form state');
  // A first operation allocates the form with the runtime's current context and configured load data;
  // a first load mounts through `mountState`, any other kind allocates here.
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
      openLayout(engineState.state);
    }
  }
  const target =
    OPERATION_INPUT_TARGET_KEY in operation
      ? readTarget(
          engineState,
          operation.target,
          operation.kind === OPERATION_KIND_ARRAY,
        )
      : -1;
  if (OPERATION_INPUT_TARGET_KEY in operation && target < 0)
    return {
      kind: 'refused',
      ref: toOccurrenceRef(
        typeof operation.target === 'number' ? operation.target : 0,
      ),
      path: $.Root,
    };
  const input = readAppliedInput(engineState, operation, target);
  const entry = captureInputEntry(engineState);
  let outcome: OperationOutcome;
  engineState.isSettling = true;
  try {
    const scope = runOperation(engineState, input, target);
    outcome = collectOutcome(engineState, engineState.state!, scope);
  } catch (error) {
    if (!(error instanceof BudgetError)) {
      discardInput(engineState, entry);
      throw error;
    }
    const segments = readSegments(
      engineState,
      engineState.state!,
      Math.max(target, 0),
    );
    const reports = collectDiscardedReports(engineState);
    discardInput(engineState, entry);
    const extent =
      engineState.state && target >= 0
        ? readExtent(engineState.state, target)
        : 0;
    outcome = composeDiscardedOutcome(input, { segments, extent }, reports);
  } finally {
    engineState.isSettling = false;
    const { state } = engineState;
    if (state) state.previousOriginals = state.injections = undefined;
  }
  return outcome;
}
