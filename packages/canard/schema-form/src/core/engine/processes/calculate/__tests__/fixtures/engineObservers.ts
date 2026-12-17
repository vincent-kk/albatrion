// Loaded as a Vitest setup file before the package entry or any test fixture.
import { vi } from 'vitest';

import type { FormEngine, OperationInput, OperationServices } from '../../structures/contract/types/formEngine';
import type { OperationOutcome } from '../../structures/contract/types/operationOutcome';

/** One operation seen at its start; the returned function, if any, receives the operation's outcome. */
export type EngineObserver = (engine: FormEngine, input: OperationInput, services: OperationServices) => ((outcome: OperationOutcome) => void) | undefined;

const observers = new Set<EngineObserver>();
const wrapped = new WeakSet<FormEngine>();
vi.mock('../../processes/prepare/utils/createPropagationEngine', async (original) => {
  const actual = await original<
    typeof import('../../processes/prepare/utils/createPropagationEngine')
  >();
  return {
    createPropagationEngine: (...args: Parameters<typeof actual.createPropagationEngine>) => {
      const engine = actual.createPropagationEngine(...args);
      if (!('unsupported' in engine)) followEngine(engine);
      return engine;
    },
  };
});

/**
 * Register an observer of every followed engine's operations until the returned function is called.
 * @param observer - Called at the start of each `operate`, in registration order.
 * @returns Detaches the observer.
 */
export function observeEngineOperations(observer: EngineObserver): () => void {
  observers.add(observer);
  return () => observers.delete(observer);
}

/**
 * Replace the engine's `operate` member by one that reports each call to the registered observers and returns the
 * engine's own outcome unchanged; the engine object keeps its identity.
 * @param engine - An engine the entries attached, before its first operation.
 */
function followEngine(engine: FormEngine): void {
  if (wrapped.has(engine)) return;
  wrapped.add(engine);
  const operate = engine.operate;
  Object.defineProperty(engine, 'operate', {
    configurable: true,
    writable: true,
    value: (input: OperationInput, services: OperationServices): OperationOutcome => {
      const after = [...observers].map((observer) => observer(engine, input, services));
      const outcome = operate(input, services);
      for (const receive of after) receive?.(outcome);
      return outcome;
    },
  });
}
