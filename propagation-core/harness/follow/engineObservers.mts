// Unit H2: the observation point of a judge that follows the new engine. harness/follow/attachEngineBinding.mts calls
// `followEngine` on every engine the copy's entries attach; harness/follow/followStepReference.mts registers observers.
// An observer sees each `FormEngine.operate` call of a followed engine: before it (the engine still at the previous
// boundary) and after it, before the entries publish the outcome.
import type { FormEngine, OperationInput, OperationServices } from '../../settle/types/engineContract/formEngine.ts';
import type { OperationOutcome } from '../../settle/types/engineContract/operationOutcome.ts';

/** One operation seen at its start; the returned function, if any, receives the operation's outcome. */
export type EngineObserver = (engine: FormEngine, input: OperationInput, services: OperationServices) => ((outcome: OperationOutcome) => void) | undefined;

const observers = new Set<EngineObserver>();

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
export function followEngine(engine: FormEngine): void {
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
