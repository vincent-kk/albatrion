import { rebaseRank } from '../../../../../../../../foundations/utils/ranks/rebaseRank';
import type { InjectionRule } from '../../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../../structures/state/types/state';
import { findPlacedRoot } from './readHandlerRank/findPlacedRoot';
import { readInstalledRanks } from './readHandlerRank/readInstalledRanks';

/**
 * Read the rank of a handler from the root of the form. It is known at compilation except below a template that stands at
 * several places, such as the levels of a recursive definition; there the ranks above the installed one are joined once.
 * @param state - The mounted layout.
 * @param owner - The field.
 * @param rule - The handler of the declaration that applies now. Each declaration of a field has a rank of its own.
 */
export function readHandlerRank(
  state: State,
  owner: number,
  { rank }: InjectionRule,
): readonly number[] {
  if (!state.graph.hasRecursiveLayout) return rank;
  const root = findPlacedRoot(state, owner);
  return root < 0 ? rank : rebaseRank(rank, readInstalledRanks(state, root));
}
