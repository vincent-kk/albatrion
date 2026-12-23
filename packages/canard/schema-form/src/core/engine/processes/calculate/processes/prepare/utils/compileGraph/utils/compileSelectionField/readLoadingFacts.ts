import type { GateInput } from '../../../../../../structures/contract/types/graphInput';
import type {
  SelectedFacts,
  SelectionContribution,
} from '../../../../../../structures/graph/types/selection';
import { CONDITION_PROPERTY_KEY } from '../../../../constants/gateCondition';

/**
 * Read the facts that loaded data is first read with, before any condition is decided: those of the declarations that
 * apply wherever the address is shown. A condition every declaration carries belongs to what surrounds the address,
 * unless it is a discriminator, by which the data chooses.
 * @param contributions - Every contribution to the address.
 * @param resolveWhere - Interns the facts of the contributions a test accepts.
 * @returns The facts.
 */
export function readLoadingFacts(
  contributions: readonly SelectionContribution[],
  resolveWhere: (
    applies: (contribution: SelectionContribution) => boolean,
  ) => SelectedFacts,
): SelectedFacts {
  const isAround = ({ schemaPath, condition }: GateInput) =>
    !(CONDITION_PROPERTY_KEY in condition) &&
    contributions.every(({ input }) =>
      input.gates.some((gate) => gate.schemaPath === schemaPath),
    );
  return resolveWhere(({ input }) =>
    input.gates.every((gate) => gate.decidesField || isAround(gate)),
  );
}
