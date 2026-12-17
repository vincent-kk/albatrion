import { JSONPointer as $ } from '@/schema-form/helpers/jsonPointer';
import {
  OPERATION_KIND_LOAD,
} from '@/schema-form/core/engine/processes/calculate/structures/contract/constants/operation';

import type { OperationInput } from '../../../../structures/contract/types/formEngine';
import type { Touch } from '../../../../structures/contract/types/operationOutcome';
import { EMPTY_LIST } from '../../../../structures/state/constants/empty';
import { createForm } from './createForm';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { OperationScope } from '../../../../structures/state/types/operationScope';
import { ENTERING_KIND_ARRIVAL } from '../../constants/operationScope';
import { appendOperationReports } from '../../collect';
import { admitSubtree } from '../../utils/lifetimes/admitSubtree';
import { appendInjectionTouches } from '../../utils/touches/appendInjectionTouches';

/**
 * Mount the form: the first operation is a load of scope `mount`, which creates the core state with the load data and
 * the context (MODEL 387, 407); every live field arrives, its lifetime admitted in layout preorder (MODEL 289), and the
 * arrivals are listed in that order of admission (contract: new-layout order).
 * @param state - The engine state; creates its form, records the context and admits the lifetimes.
 * @param input - The first operation, a load (another kind runs on `allocateForm`'s state, see `runOperation`).
 * @param manual - Whether automatic writes are held off for the mount's load (MODEL 339-341), as for any load.
 * @returns What the mount did.
 * @throws Error when the input is not a load (the engine's `operate` allocates the state for any other first input)
 */
export function mountForm(
  state: EngineState,
  input: OperationInput,
  manual: boolean,
): OperationScope {
  if (input.kind !== OPERATION_KIND_LOAD)
    throw new Error(
      'unsupported: a first operation with no state (the engine allocates one)',
    );
  state.context = input.context ?? state.context;
  const form = createForm(
    state.compiled.graph,
    input.value,
    { [$.Context]: state.context },
    undefined,
    manual,
    state.guard,
    (allocated) => {
      state.form = allocated;
    },
  );
  const admitted = admitSubtree(state, form, 0, []);
  const reports = appendOperationReports(state, form);
  const touches: Touch[] = [];
  appendInjectionTouches(form, -1, touches);
  return {
    candidates: admitted,
    entering: ENTERING_KIND_ARRIVAL,
    loadScope: 0,
    target: 0,
    isWrite: false,
    commits: true,
    interactionResets: undefined,
    touches,
    reports,
    emission: undefined,
    departures: EMPTY_LIST,
    relocations: EMPTY_LIST,
    addressed: EMPTY_LIST,
    verbResult: undefined,
  };
}
