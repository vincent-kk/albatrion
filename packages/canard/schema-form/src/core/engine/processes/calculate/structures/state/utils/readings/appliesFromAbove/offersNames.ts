import type { GateCoordinate } from '../../../../graph/types/selection';
import type { FormReading } from '../../../types/formReading';
import type { InstanceMap } from '../../../types/occurrenceTable';
import type { ReadDecision } from '../../../types/readDecision';
import { findLiveTwin } from '../../selections/findLiveTwin';
import { matchesGate } from '../../selections/matchesGate';

/** What the answers met in one question offer, by instance and number (`ReadDecision.answers`). */
export type KnownOffers = Map<InstanceMap, Map<number, boolean>>;

/**
 * Tell whether one condition gives the names behind it away. An answer of the place and the
 * condition of a declaration that several ways bring join `active`s of fields with conditions of fragments, so the conditions behind it are asked one by one.
 */
export function offersNames(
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
    const { enclosingInstance, answers } = instance.place!;
    const offered = known.get(instance) ?? new Map<number, boolean>();
    known.set(instance, offered);
    const answer =
      offered.get(question) ??
      answers[question].conditionLists.some((list) =>
        list.every((behind) =>
          offersNames(state, enclosingInstance, behind, known, read),
        ),
      );
    offered.set(question, answer);
    return answer;
  }
  const ways = state.contentTemplate[instance[0]]?.joinedGates?.get(
    guard.occurrence,
  );
  if (ways) {
    if (!read && isMet(state, gate)) return true;
    const offered = known.get(instance) ?? new Map<number, boolean>();
    known.set(instance, offered);
    const answer =
      offered.get(-1 - guard.occurrence) ??
      ways.some((way) =>
        way.every((behind) => offersNames(state, instance, behind, known, read)),
      );
    offered.set(-1 - guard.occurrence, answer);
    return answer;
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
