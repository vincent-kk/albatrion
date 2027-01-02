import type { WalkedAround } from '../../../../../structures/graph/types/graphAdmission';
import type { RootStanding } from '../../../../../structures/graph/types/relation';

/**
 * Find a way of a declaration that does not apply. Nothing below it runs, so any one will do.
 * @param walked - The declaration, with the ways of its address.
 */
export function findOwnStanding({ walk, nodes }: WalkedAround): RootStanding {
  const way = walk.ways[nodes[0]].find(({ standing }) => standing);
  return way?.standing ?? { root: -1, rank: [], depths: [0], position: 0 };
}
