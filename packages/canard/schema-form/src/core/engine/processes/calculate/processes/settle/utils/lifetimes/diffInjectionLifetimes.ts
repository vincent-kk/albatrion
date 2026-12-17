import type { SettledOutcome } from '../../../../structures/contract/types/operationOutcome';
import type { EngineState } from '../../../../structures/state/types/engineState';
import type { Form } from '../../../../structures/state/types/form';
import { diffLifetimes } from './diffLifetimes';
import { admitSubtree } from './admitSubtree';

/**
 * Include arrays reached by reaction writes outside the caller's subtree in the final lifetime comparison.
 * @param state - The engine and its prior lifetime bindings.
 * @param form - The form at its chosen checkpoint.
 * @param target - The caller subtree already compared, or a negative id for a context change.
 * @param previousOperation - The operation number at entry.
 * @param arrivals - Gains newly admitted lifetimes.
 * @param departures - Ended lifetimes already found by the caller operation.
 * @returns Departures after including the changed arrays.
 */
export function diffInjectionLifetimes(
  state: EngineState, form: Form, target: number, previousOperation: number, arrivals: number[],
  departures: SettledOutcome['departures'],
): SettledOutcome['departures'] {
  if (form.operation === previousOperation || !form.injections) return departures;
  const arrays = form.injections.regions ? new Set([...form.injections.arrays, ...form.injections.regions]) : form.injections.arrays;
  if (!arrays.size) return departures;
  const ended = [...departures];
  for (const array of arrays) {
    if (!form.live[array] || array === target) continue;
    let parent = form.parent[array];
    while (parent >= 0 && parent !== target && !arrays.has(parent)) parent = form.parent[parent];
    if (parent < 0) {
      ended.push(...diffLifetimes(state, form, array, arrivals));
      if (form.injections.regions?.has(array)) admitSubtree(state, form, array, arrivals);
    }
  }
  return ended;
}
