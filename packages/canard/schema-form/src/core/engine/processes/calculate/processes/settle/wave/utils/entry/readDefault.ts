import type { State } from '../../../../../structures/state/types/state';
import { readSelection } from '../../../../../structures/state/utils/selections/readSelection';

/**
 * Read the default the declarations that apply state for a field.
 * @param state - The mounted state; reads the selection of the field.
 * @param id - A field occurrence.
 * @returns The default value, or undefined when the field has none.
 */
export function readDefault(state: State, id: number): unknown {
  const template = state.template[id];
  const localIndex = state.local[id];
  if (template.selections?.has(localIndex))
    return readSelection(state, id)?.default;
  return template.defaults[localIndex];
}
