import { ARRAY, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { protectInjectionList } from './protectInjectionValue/utils/protectInjectionList';
import { protectInjectionObject } from './protectInjectionValue/utils/protectInjectionObject';

/**
 * Combine a proposed portion with the portions preserved by a load or scoped reset (MODEL 387, 393, 397).
 * @param state - The working state and its initial portions.
 * @param target - A mounted occurrence, or absence for a new place.
 * @param value - The private proposal.
 * @param initial - The parent's initial portion for this place, including rejected data.
 * @returns The permitted proposal with protected and unnamed initial portions carried forward.
 */
export function protectInjectionValue(state: State, target: number | undefined, value: unknown, initial?: unknown): unknown {
  if (!state.loading || target === undefined) return value === undefined ? initial : value;
  if (state.protectedSlots.has(state.slot[target])) return state.stored[state.slot[target]];
  const loaded = state.injections!.loadedContainers.get(target);
  if (state.kind[target] === ARRAY)
    return protectInjectionList(state, target, value === undefined ? initial : value, Array.isArray(loaded) ? loaded : undefined, protectInjectionValue);
  if (state.kind[target] === OBJECT)
    return protectInjectionObject(state, target, value === undefined ? initial : value, Array.isArray(loaded) ? undefined : loaded, protectInjectionValue);
  return value === undefined ? initial : value;
}
