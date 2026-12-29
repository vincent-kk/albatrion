import type {
  SelectedFacts,
  SelectionContribution,
} from '../../../../../../structures/graph/types/selection';

/**
 * Read the facts that loaded data is first read with, before any condition is decided: the types and output options of
 * the declarations that no fragment has to be chosen for. The `active` of a field, its own or one around it, does not
 * matter. A fragment that took part in the decision that chooses it would make the result depend on the author order.
 * @param resolveWhere - Interns the facts of the contributions a test accepts.
 * @returns The facts; without a field where only fragments declare one.
 */
export function readLoadingFacts(
  resolveWhere: (
    applies: (contribution: SelectionContribution) => boolean,
  ) => SelectedFacts,
): SelectedFacts {
  return resolveWhere(({ input }) =>
    input.gates.every((gate) => gate.isOfField || gate.isAssumed),
  );
}
