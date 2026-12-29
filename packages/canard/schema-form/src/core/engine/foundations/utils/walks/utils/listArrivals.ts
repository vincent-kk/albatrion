import type { Arrival, WalkGraph } from '../types/walkGraph';

/**
 * List how the pieces of some declarations arrive.
 * @param group - The declarations, those whose arrivals count first in front.
 * @param readPieces - Reads the pieces of a declaration that apply.
 */
export const listArrivals = <Node>(
  group: readonly Arrival<Node>[],
  readPieces: WalkGraph<Node>['readPieces'],
): Arrival<Node>[] =>
  group.flatMap(({ node: holder, rank, hops }) =>
    readPieces(holder).map(({ node, place }) => ({
      node,
      rank: [...rank, ...place],
      hops: [...hops, 0],
    })),
  );
