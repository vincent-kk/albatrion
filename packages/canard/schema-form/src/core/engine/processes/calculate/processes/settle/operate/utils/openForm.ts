import { OPERATION_KIND_LOAD } from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';
import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';

import type { OperationInput } from '../../../../structures/contract/types/calculator';
import type { MountServices } from '../../../../structures/contract/types/graphInput';
import type { EngineState } from '../../../../structures/state/types/engineState';
import { copyLoadData } from '../../../../structures/state/utils/values/copyLoadData';
import { openLayout } from '../../wave';
import { allocateState } from './allocateState';

/**
 * Allocate a form that holds nothing for its first operation, with the configured load data, and show the fields no
 * condition hides. A load mounts the form itself. The first input that fails, or that installs nothing, gives the form up
 * again with everything else it did.
 * @param engineState - The engine state without a form; gains the form.
 * @param services - The mount's load data.
 * @param operation - The first operation.
 * @throws BudgetError when the form shows more than a form may.
 */
export function openForm(
  engineState: EngineState,
  services: MountServices,
  operation: OperationInput,
): void {
  if (operation.kind === OPERATION_KIND_LOAD) return;
  const state = allocateState(
    engineState.compiled.graph,
    { [$.Context]: engineState.context },
    undefined,
    engineState.guard,
  );
  state.loadData = copyLoadData(services.initialData);
  engineState.state = state;
  openLayout(state);
}
