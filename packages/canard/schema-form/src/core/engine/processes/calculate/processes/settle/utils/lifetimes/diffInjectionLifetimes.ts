import type { SettledOutcome } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { State } from '../../../../structures/state/types/state';
import { diffLifetimes } from './diffLifetimes';
import { admitSubtree } from './admitSubtree';

/**
 * Include arrays reached by reaction writes outside the caller's subtree in the final lifetime comparison.
 * @param engineState - The engine and its prior lifetime bindings.
 * @param state - The settled state.
 * @param target - The caller subtree already compared, or a negative id for a context change.
 * @param previousOperation - The operation number at entry.
 * @param arrivals - Gains newly admitted lifetimes.
 * @param departures - Ended lifetimes already found by the caller operation.
 * @returns Departures after including the changed arrays.
 */
export function diffInjectionLifetimes(
  engineState: EngineState, state: State, target: number, previousOperation: number, arrivals: number[],
  departures: SettledOutcome['departures'],
): SettledOutcome['departures'] {
  if (state.operation === previousOperation || !state.injections) return departures;
  const arrays = state.injections.regions ? new Set([...state.injections.arrays, ...state.injections.regions]) : state.injections.arrays;
  if (!arrays.size) return departures;
  const ended = [...departures];
  for (const array of arrays) {
    if (!state.live[array] || array === target) continue;
    let parent = state.parent[array];
    while (parent >= 0 && parent !== target && !arrays.has(parent)) parent = state.parent[parent];
    if (parent < 0) {
      // A list spread into the arguments of a call fails beyond some 100,000 entries.
      for (const departure of diffLifetimes(engineState, state, array, arrivals)) ended.push(departure);
      if (state.injections.regions?.has(array)) admitSubtree(engineState, state, array, arrivals);
    }
  }
  return ended;
}
