import { OPERATION_KIND_LOAD } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { OperationInput } from '../../../../structures/contract/types/calculator';
import type { MountServices } from '../../../../structures/contract/types/graphInput';
import type { SettledOutcome } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { copyLoadData } from '../../../../structures/state/utils/values/copyLoadData';
import {
  collectDiscardedReports,
  composeDiscardedOutcome,
} from '../../collect';
import { OPERATION_INPUT_TARGET_KEY } from '../../constants/operationScope';
import { BudgetError } from '../../utils/errors/BudgetError';
import { openLayout } from '../../wave';
import { allocateState } from './allocateState';

/**
 * Prepare a form that holds nothing for its first operation: read the runtime's current context and, unless the
 * operation is a load, which mounts the form itself, allocate the form with the configured load data.
 * @param engineState - The engine state without a form; gains the context and the form.
 * @param services - The mount's initial context and load data.
 * @param operation - The first operation.
 * @returns The outcome of the operation when the form cannot be opened, because it shows more than a form may; the engine
 *   then holds no form, so every later operation is told the same.
 * @throws Any other error, after the form was given up.
 */
export function openForm(
  engineState: EngineState,
  services: MountServices,
  operation: OperationInput,
): SettledOutcome | undefined {
  engineState.context = services.readContext
    ? services.readContext()
    : services.context;
  if (operation.kind === OPERATION_KIND_LOAD) return undefined;
  const state = allocateState(
    engineState.compiled.graph,
    { [$.Context]: engineState.context },
    undefined,
    engineState.guard,
  );
  state.loadData = copyLoadData(services.initialData);
  engineState.state = state;
  try {
    openLayout(state);
    return undefined;
  } catch (error) {
    let reports: ReturnType<typeof collectDiscardedReports>;
    try {
      if (!(error instanceof BudgetError)) throw error;
      reports = collectDiscardedReports(engineState);
    } finally {
      engineState.state = undefined;
    }
    const target =
      OPERATION_INPUT_TARGET_KEY in operation ? operation.target : 0;
    const segments = typeof target === 'number' ? [] : target.segments;
    return composeDiscardedOutcome(operation, { segments, extent: 0 }, reports);
  }
}
