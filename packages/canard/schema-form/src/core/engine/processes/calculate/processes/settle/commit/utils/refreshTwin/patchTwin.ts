import type { State } from '../../../../../structures/state/types/state';
import { hasOutputKey } from '../../../../../structures/state/utils/values/hasOutputKey';
import { isSameOutput } from '../../../../../structures/state/utils/values/isSameOutput';

/**
 * Refresh values at existing positions or keys. Omission preserves the declared place for a reappearing key.
 * @param state - Form holding the kids' solved values and placement.
 * @param twin - Container whose shape still matches the full output.
 * @param childOccurrences - Child occurrences reached by the rebuild walk.
 * @returns True if at least one placed value differs from its previous value.
 */
export function patchTwin(state: State, twin: Record<string, unknown> | unknown[], childOccurrences: readonly number[]): boolean {
  let changed = false;
  for (let childIndex = 0; childIndex < childOccurrences.length; childIndex++) {
    const childOccurrence = childOccurrences[childIndex];
    const value = state.placeChild[childOccurrence](state, childOccurrence);
    if (Array.isArray(twin)) {
      const position = state.pos[state.slot[childOccurrence]];
      changed ||= !isSameOutput(twin[position], value);
      twin[position] = value;
    } else {
      const key = state.template[childOccurrence].key[state.local[childOccurrence]];
      const previous = twin[key];
      changed ||= !isSameOutput(previous, value);
      if ((previous !== undefined || hasOutputKey(twin, key)) !== (value !== undefined))
        Object.defineProperty(twin, key, { value, enumerable: value !== undefined, configurable: true, writable: true });
      else twin[key] = value;
    }
  }
  return changed;
}
