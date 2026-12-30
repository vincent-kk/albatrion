import type { WalkedAround } from '../../../../../structures/graph/types/graphAdmission';

/**
 * Take the conditions of a declaration away from it and its ways; those of what holds it stay.
 * @param walked - The declaration, with the ways of its address.
 */
export function freeWays(walked: WalkedAround): WalkedAround {
  const { walk, contributions, nodes } = walked;
  const own = new Set(
    nodes.flatMap((node) => {
      const copies = [...(walk.copies?.values() ?? [])];
      return copies.find((all) => all.includes(node)) ?? [node];
    }),
  );
  const isOwn = (node: number): boolean => own.has(node);
  return {
    ...walked,
    walk: {
      ...walk,
      ways: walk.ways.map((ways, node) =>
        isOwn(node) ? ways.map((way) => ({ ...way, guards: [] })) : ways,
      ),
    },
    contributions: contributions.map((each, node) =>
      isOwn(node) ? { ...each, guards: [] } : each,
    ),
  };
}
