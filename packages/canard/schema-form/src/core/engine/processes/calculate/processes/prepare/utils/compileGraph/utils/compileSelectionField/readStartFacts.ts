import type {
  GateCoordinate,
  SelectedFacts,
  SelectionPlan,
} from '../../../../../../structures/graph/types/selection';

/**
 * Read the facts that a field starts with. `initial` are those while no condition holds. `loading` are those that loaded data is
 * first read with, before any condition is decided: the types and output options of the declarations that no fragment has to be
 * chosen for. The `active` of a field, its own or one around it, does not matter there. A fragment that took part in the decision
 * that chooses it would make the result depend on the author order.
 * @param resolveWhere - Interns the facts of what applies while the conditions hold that a test accepts.
 * @returns Both; without a field where only fragments declare one. They are one object where no condition that was asked for the
 *   first answers otherwise for the second.
 */
export function readStartFacts(
  resolveWhere: (holds: (guard: GateCoordinate) => boolean) => SelectedFacts,
): Pick<SelectionPlan, 'initial' | 'loading'> {
  let isAskedAgain = false;
  const initial = resolveWhere((guard) => {
    isAskedAgain ||= holdsWhileLoading(guard);
    return false;
  });
  return {
    initial,
    loading: isAskedAgain ? resolveWhere(holdsWhileLoading) : initial,
  };
}

/** Tell the `active` of a field from the condition of a fragment. */
const holdsWhileLoading = ({ isOfField, isAssumed }: GateCoordinate): boolean =>
  (isOfField ?? isAssumed) === true;
