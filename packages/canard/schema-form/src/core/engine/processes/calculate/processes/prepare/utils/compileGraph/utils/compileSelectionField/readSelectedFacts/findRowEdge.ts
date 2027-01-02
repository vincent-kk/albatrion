import type { ContributionInput, EdgeInput } from '../../../../../../../structures/contract/types/graphInput';
import type { AppliedContributions } from '../../../../../../../structures/graph/types/selection';

/**
 * Find the candidate whose node gives the row of the declaration that decides it, where the first candidate that holds it is not the
 * one. The leading one goes first among those with the first open way to it: written out, each way has a declaration of its own.
 * @param selected - The contributions that apply.
 * @param typed - The declaration.
 * @param leading - The candidate whose node shows the field.
 * @param later - Those that lack the first open way (`AppliedContributions.later`).
 */
export function findRowEdge(
  selected: AppliedContributions['contributions'],
  typed: ContributionInput,
  leading: EdgeInput,
  later?: AppliedContributions['later'],
): EdgeInput | undefined {
  const copies = selected.filter(({ input }) => input.id === typed.id && input.kinds);
  const own = copies.filter((copy) => !later?.has(copy));
  const { edge } = own.find((copy) => copy.edge === leading) ?? own[0] ?? copies[0] ?? {};
  return edge === copies[0]?.edge ? undefined : edge;
}
