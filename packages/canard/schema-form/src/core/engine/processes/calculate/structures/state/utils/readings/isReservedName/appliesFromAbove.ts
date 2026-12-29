import type { InstanceMap } from '../../../types/occurrenceTable';
import type { GateCoordinate, SelectionContribution } from '../../../../graph/types/selection';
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
  const known: KnownOffers = new Map();
  return guards.every((guard) =>
    offersNames(state, state.instanceMap[child], guard, known, read),
  );
}

/** What the answers met in one question offer, by instance and question. */
type KnownOffers = Map<InstanceMap, (boolean | undefined)[]>;

/**
 * Tell whether one condition gives the names behind it away. An answer of the place joins `active`s of fields with
 * conditions of fragments, so the conditions behind it are asked one by one.
 * An answer that needs two of its lists is asked for one: the declaration that needs only one of them gives the same names.
 */
function offersNames(
  state: FormReading,
  instance: InstanceMap,
  guard: GateCoordinate,
  known: KnownOffers,
  read?: ReadDecision,
): boolean {
  if (guard.isOfField) return true;
  const gate = instance[guard.occurrence];
  const question = instance.place?.questions.get(guard.occurrence);
  if (question !== undefined) {
    if (!read && state.solved[gate] === true) return true;
    const { enclosing, answers } = instance.place!;
    const offered = known.get(instance) ?? [];
    known.set(instance, offered);
    return (offered[question] ??= answers[question].conditionLists.some(
      (list) =>
        list.every((behind) =>
          offersNames(state, enclosing, behind, known, read),
        ),
    ));
  }
  const host = state.template[gate].owner[state.local[gate]];
  return (
    findLiveTwin(state, state.instanceMap[gate][host], read) >= 0 &&
    matchesGate(state, instance, guard, read)
  );
}
