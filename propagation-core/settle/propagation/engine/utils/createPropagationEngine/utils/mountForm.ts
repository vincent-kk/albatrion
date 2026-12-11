import type { OperationInput } from '../../../../../types/engineContract/formEngine';
import { createForm } from '../../../../operation';
import type { EngineState } from '../../../../types/engineState';
import type { OperationScope } from '../../../../types/operationScope';
import { collectFailureReports } from './collectFailureReports';
import { listSubtree } from './listSubtree';

/**
 * Mount the form: the first operation is a load of scope `mount`, which creates the core state with the load data and
 * the context (MODEL 387, 404); every live field arrives.
 * @param state - The engine state; creates its form and records the context.
 * @param input - The first operation.
 * @param manual - Whether automatic writes are held off.
 * @returns What the mount did.
 * @throws Error when the first operation is not a load, or holds automatic writes off (the core loads with them on)
 */
export function mountForm(state: EngineState, input: OperationInput, manual: boolean): OperationScope {
  if (input.kind !== 'load') throw new Error('unsupported: an operation before the mount');
  if (manual) throw new Error('unsupported: a mount with automatic writes off');
  state.context = input.context ?? state.context;
  const form = (state.form = createForm(state.compiled.graph, input.value, { '@': state.context }));
  return { candidates: listSubtree(form, 0), entering: 'arrival', loadScope: 0, target: 0, isWrite: false, commits: true, touches: [], reports: collectFailureReports(state) };
}
