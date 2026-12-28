import { rebaseRank } from '../../../../../../../../foundations/utils/ranks/rebaseRank';
import type { InjectionRule } from '../../../../../../structures/state/types/injectionState';
import type { State } from '../../../../../../structures/state/types/state';
import { findPlacedInstance } from './readHandlerRank/findPlacedInstance';
import { readInstalledRanks } from './readHandlerRank/readInstalledRanks';

/**
 * Read the rank of a handler from the root of the form. It is known at compilation except below a template that several
 * places or conditions bring, such as the levels of a recursive definition; there the place in effect completes it.
 * @param state - The mounted layout.
 * @param owner - The field.
 * @param rule - The handler of the declaration that applies now. Each declaration of a field has a rank of its own.
 */
export function readHandlerRank(
  state: State,
  owner: number,
  { rank }: InjectionRule,
): readonly number[] {
  if (!state.graph.hasPlacedRanks) return rank;
  const placed = findPlacedInstance(state, owner);
  return placed ? rebaseRank(rank, readInstalledRanks(state, placed)) : rank;
}
