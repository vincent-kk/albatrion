import type { SelectionContribution } from '../../../../graph/types/selection';
import type { FormReading } from '../../../types/formReading';
import type { ReadDecision } from '../../../types/readDecision';
import { findLiveTwin } from '../../selections/findLiveTwin';
import { matchesGate } from '../../selections/matchesGate';

/**
 * Tell whether every condition of a contribution lets it offer a name of an object, shown or hidden. The `active` of a
 * field shows or hides the field without giving its name away. A fragment offers its names while it applies, and none
 * applies in a hidden object: its conditions have nothing to read there.
 * @param state - The form; reads the decided conditions.
 * @param child - The first occurrence at the name.
 * @param contribution - A contribution at the name.
 * @param read - Reads the conditions when they are not the ones in effect.
 * @returns Whether the contribution offers the name.
 */
export function appliesFromAbove(
  state: FormReading,
  child: number,
  { guards }: SelectionContribution,
  read?: ReadDecision,
): boolean {
  const instance = state.instanceMap[child];
  return guards.every((guard) => {
    if (guard.isOfField) return true;
    const gate = instance[guard.occurrence];
    const { host } = state.template[gate].boundGates!.get(state.local[gate])!;
    return (
      findLiveTwin(state, state.instanceMap[gate][host], read) >= 0 &&
      matchesGate(state, instance, guard, read)
    );
  });
}
