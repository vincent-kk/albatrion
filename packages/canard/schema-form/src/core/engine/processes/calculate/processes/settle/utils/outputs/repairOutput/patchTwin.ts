import type { State } from '../../../../../structures/state/types/state';
import { hasOutputKey } from '../../../../../structures/state/utils/values/hasOutputKey';
import { isSameOutput } from '../../../../../structures/state/utils/values/isSameOutput';

/**
 * Set the places of the children that changed in a twin whose shape still holds. A child of an object that places nothing
 * keeps its reserved place, so its key returns where the declaration has it.
 * @param state - The state; reads the children's solved values and placement.
 * @param twin - The twin, edited in place.
 * @param children - The children.
 * @returns Whether some placed value differs from the one before.
 */
export function patchTwin(
  state: State,
  twin: Record<string, unknown> | unknown[],
  children: readonly number[],
): boolean {
  let isChanged = false;
  for (let index = 0; index < children.length; index++) {
    const child = children[index];
    const value = state.placeChild[child](state, child);
    if (Array.isArray(twin)) {
      const position = state.pos[state.slot[child]];
      isChanged ||= !isSameOutput(twin[position], value);
      twin[position] = value;
      continue;
    }
    const key = state.template[child].key[state.local[child]];
    const previous = twin[key];
    isChanged ||= !isSameOutput(previous, value);
    const isShown = value !== undefined;
    if ((previous !== undefined || hasOutputKey(twin, key)) === isShown)
      twin[key] = value;
    else
      Object.defineProperty(twin, key, {
        value,
        enumerable: isShown,
        configurable: true,
        writable: true,
      });
  }
  return isChanged;
}
