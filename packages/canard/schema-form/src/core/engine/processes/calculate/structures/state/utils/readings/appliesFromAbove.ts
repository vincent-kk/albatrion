import type {
  GateCoordinate,
  SelectionContribution,
} from '../../../graph/types/selection';
import type { FormReading } from '../../types/formReading';
import type { InstanceMap } from '../../types/occurrenceTable';
import type { ReadDecision } from '../../types/readDecision';
import { findLiveTwin } from '../selections/findLiveTwin';
import { matchesGate } from '../selections/matchesGate';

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

/** What the answers met in one question offer, by instance and number (`ReadDecision.answers`). */
type KnownOffers = Map<InstanceMap, Map<number, boolean>>;

/**
 * Tell whether one condition gives the names behind it away. An answer of the place and the
 * condition of a declaration that several ways bring join `active`s of fields with conditions of fragments, so the conditions behind it are asked one by one.
 */
function offersNames(
  state: FormReading,
  instance: InstanceMap,
  guard: GateCoordinate,
  known: KnownOffers,
  read?: ReadDecision,
): boolean {
  if (guard.isOfField) return true;
  const gate: number | undefined = instance[guard.occurrence];
  const question = instance.place?.questions.get(guard.occurrence);
  if (question !== undefined) {
    if (!read && isMet(state, gate)) return true;
    const { enclosing, answers } = instance.place!;
    const offered = known.get(instance) ?? new Map<number, boolean>();
    known.set(instance, offered);
    const met =
      offered.get(question) ??
      answers[question].conditionLists.some((list) =>
        list.every((behind) =>
          offersNames(state, enclosing, behind, known, read),
        ),
      );
    offered.set(question, met);
    return met;
  }
  const ways = state.contentTemplate[instance[0]]?.joinedGates?.get(
    guard.occurrence,
  );
  if (ways) {
    if (!read && isMet(state, gate)) return true;
    const offered = known.get(instance) ?? new Map<number, boolean>();
    known.set(instance, offered);
    const met =
      offered.get(-1 - guard.occurrence) ??
      ways.some((way) =>
        way.every((behind) => offersNames(state, instance, behind, known, read)),
      );
    offered.set(-1 - guard.occurrence, met);
    return met;
  }
  // A condition inside what is not laid out has nothing to read yet, so it chooses no piece.
  if (gate === undefined) return guard.isAssumed === true;
  // Nor has one in a hidden object, whatever was decided before.
  return isHostLive(state, gate, read)
    ? matchesGate(state, instance, guard, read)
    : guard.isAssumed === true;
}

/** Tell whether the object shows in which a condition stands. A hidden one leaves its conditions as they were decided before. */
const isHostLive = (
  state: FormReading,
  gate: number,
  read?: ReadDecision,
): boolean => {
  const map = state.instanceMap[gate];
  const host = map[state.template[gate].owner[state.local[gate]]];
  // While the value turns the address into another kind, the place that shows is no longer the one selected.
  return (
    findLiveTwin(state, host, read) >= 0 ||
    state.selectionAt[host]?.twins.some((twin) => state.live[map[twin]]) === true
  );
};

/** Tell whether a condition is met now, in an object that shows. */
const isMet = (state: FormReading, gate: number | undefined): boolean =>
  gate !== undefined && state.solved[gate] === true && isHostLive(state, gate);
