import type { State } from '../../../../structures/state/types/state';
import { installInitial } from './installInitial';
import { restartFields } from './restartFields';

/**
 * Start a row over in its instance: its value is the supplied one for every field, hidden ones included, its rules have
 * observed nothing, and its empty fields may take their defaults.
 * The load data a reset goes back to stays.
 * @param state - The state inside the caller's input.
 * @param item - The representative occurrence of the item.
 * @param value - The supplied row.
 */
export function restartItem(state: State, item: number, value: unknown): void {
  installInitial(state, item, value, 'keep');
  const twins = state.template[item].twinsAfter[state.local[item]] ?? [];
  for (const twin of [
    item,
    ...twins.map((local) => state.instanceMap[item][local]),
  ])
    restartFields(state, twin);
  if (state.graph.hasConditions) state.work.arrivals.set(item, item);
  state.work.layoutQueue.add(item);
}
