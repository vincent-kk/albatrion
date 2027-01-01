import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';

/**
 * Read the lifetime a field occurrence holds now: its ref while the occurrence's generation is the one the ref was
 * given at (a reused range starts a new generation, so an ended lifetime is never found again).
 * @param engineState - The engine state.
 * @param state - The core state.
 * @param id - A field occurrence.
 * @returns The ref, or -1 when the occurrence holds no admitted lifetime.
 */
export function readRef(engineState: EngineState, state: State, id: number): number {
  const ref = engineState.refOf[id];
  return ref !== undefined && engineState.refGen[id] === state.generation[id] ? ref : -1;
}
