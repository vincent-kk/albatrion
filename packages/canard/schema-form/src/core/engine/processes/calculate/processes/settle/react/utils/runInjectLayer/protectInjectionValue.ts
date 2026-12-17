import { ARRAY, OBJECT } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { Form } from '../../../../../structures/state/types/form';
import { protectInjectionList } from './protectInjectionValue/utils/protectInjectionList';
import { protectInjectionObject } from './protectInjectionValue/utils/protectInjectionObject';

/**
 * Combine a proposed portion with the portions preserved by a load or scoped reset (MODEL 387, 393, 397).
 * @param form - The working form and its initial portions.
 * @param target - A mounted occurrence, or absence for a new place.
 * @param value - The private proposal.
 * @param initial - The parent's initial portion for this place, including rejected data.
 * @returns The permitted proposal with protected and unnamed initial portions carried forward.
 */
export function protectInjectionValue(form: Form, target: number | undefined, value: unknown, initial?: unknown): unknown {
  if (!form.loading || target === undefined) return value === undefined ? initial : value;
  if (form.protectedSlots.has(form.slot[target])) return form.stored[form.slot[target]];
  const loaded = form.injections!.loadedContainers.get(target);
  if (form.kind[target] === ARRAY)
    return protectInjectionList(form, target, value === undefined ? initial : value, Array.isArray(loaded) ? loaded : undefined, protectInjectionValue);
  if (form.kind[target] === OBJECT)
    return protectInjectionObject(form, target, value === undefined ? initial : value, Array.isArray(loaded) ? undefined : loaded, protectInjectionValue);
  return value === undefined ? initial : value;
}
