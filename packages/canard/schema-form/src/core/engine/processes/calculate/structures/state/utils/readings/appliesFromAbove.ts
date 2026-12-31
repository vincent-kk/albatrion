import type { SelectionContribution } from '../../../graph/types/selection';
import type { FormReading } from '../../types/formReading';
import type { InstanceMap } from '../../types/occurrenceTable';
import type { ReadDecision } from '../../types/readDecision';
import { offersNames, type KnownOffers } from './appliesFromAbove/offersNames';

/**
 * Tell whether every condition of a contribution lets it offer a name of an object, shown or hidden. The `active` of a
 * field shows or hides the field without giving its name away. A fragment offers its names while it applies, and none
 * applies in a hidden object: its conditions have nothing to read there. So no piece bars a branch that nothing chooses either,
 * and the branch offers its names (`GateCoordinate.isAssumed`). Otherwise what was loaded into a closed field is lost.
 * @param state - The form; reads the decided conditions.
 * @param instance - The instance the contribution is bound in, or the one a row or a level that is not laid out would have
 *   (`bindPlace`).
 * @param contribution - A contribution at the name.
 * @param read - Reads the conditions when they are not the ones in effect.
 * @returns Whether the contribution offers the name.
 */
export function appliesFromAbove(
  state: FormReading,
  instance: InstanceMap,
  { guards }: Pick<SelectionContribution, 'guards'>,
  read?: ReadDecision,
): boolean {
  const known: KnownOffers = new Map();
  return guards.every((guard) =>
    offersNames(state, instance, guard, known, read),
  );
}
