// Loaded as a Vitest setup file before the package entry or any test fixture.
import { vi } from 'vitest';

import type { Calculator, OperationInput } from '../../structures/contract/types/calculator';
import type { OperationOutcome } from '../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../structures/state/types/engineState';

/** One operation seen at its start; the returned function, if any, receives the operation's outcome. */
export type EngineObserver = (engine: Calculator, input: OperationInput) => ((outcome: OperationOutcome) => void) | undefined;

const observers = new Set<EngineObserver>();
const wrapped = new WeakSet<Calculator>();
const states = new WeakMap<Calculator, EngineState>();
/** The engine whose operation is about to start. */
let entering: Calculator | undefined;
vi.mock('../../processes/prepare/utils/createCalculator', async (original) => {
  const actual = await original<
    typeof import('../../processes/prepare/utils/createCalculator')
  >();
  return {
    createCalculator: (...args: Parameters<typeof actual.createCalculator>) => {
      const engine = actual.createCalculator(...args);
      if (!('unsupported' in engine)) followEngine(engine);
      return engine;
    },
  };
});

vi.mock('../../processes/settle/operate/utils/operate', async (original) => {
  const actual = await original<
    typeof import('../../processes/settle/operate/utils/operate')
  >();
  return {
    operate: (...args: Parameters<typeof actual.operate>) => {
      if (entering) states.set(entering, args[0]);
      entering = undefined;
      return actual.operate(...args);
    },
  };
});

/**
 * Read the state behind an engine's contract.
 * @param engine - A followed engine after its first operation.
 * @returns The state the engine keeps; it changes with the next operation.
 * @throws Error when the engine has run no followed operation.
 */
export function readEngineState(engine: Calculator): EngineState {
  const state = states.get(engine);
  if (!state) throw new Error('Expected an engine after its first operation');
  return state;
}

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
function followEngine(engine: Calculator): void {
  if (wrapped.has(engine)) return;
  wrapped.add(engine);
  const operate = engine.operate;
  Object.defineProperty(engine, 'operate', {
    configurable: true,
    writable: true,
    value: (input: OperationInput): OperationOutcome => {
      const after = [...observers].map((observer) => observer(engine, input));
      entering = engine;
      const outcome = operate(input);
      for (const receive of after) receive?.(outcome);
      return outcome;
    },
  });
}
