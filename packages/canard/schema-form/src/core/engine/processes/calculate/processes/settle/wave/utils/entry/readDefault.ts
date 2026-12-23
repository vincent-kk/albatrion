import type { State } from '../../../../../structures/state/types/state';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';

/**
 * Selects the default of a field: its group's element while the group's active gate holds, else its own.
 * @param state - The mounted state; its solved gate values are read.
 * @param id - A field occurrence.
 * @returns The default value, or undefined when the field has none.
 */
export function readDefault(state: State, id: number): unknown {
  const template = state.template[id];
  const localIndex = state.local[id];
  if (template.selections?.has(localIndex))
    return readSelection(state, id)?.default;
  const gd = template.groupDefault[localIndex];
  if (
    gd !== null &&
    (gd[0] < 0 || state.solved[state.instanceMap[id][gd[0]]] === true)
  )
    return gd[1];
  return template.defaults[localIndex];
}
