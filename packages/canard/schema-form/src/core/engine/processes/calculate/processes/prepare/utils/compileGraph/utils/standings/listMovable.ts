import type { WalkWay } from '../../../../../../structures/graph/types/selection';

/**
 * List the declarations of an address that several ways bring, directly or by what leads to them. A piece stands at its own last
 * way and not below that of its holder: behind `{$ref: D, allOf: [{$ref: D}]}` the `allOf` brings `D` last, and an `anyOf` of `D`
 * comes last by the reference beside it.
 * @param ways - The ways to each one, and behind them those to what only leads to others.
 * @param count - How many are declarations.
 */
export function listMovable(
  ways: readonly (readonly WalkWay[])[],
  count: number,
): readonly number[] {
  const known = new Map<number, boolean>();
  const isMovable = (node: number): boolean => {
    const answer =
      known.get(node) ??
      (ways[node].length > 1 ||
        ways[node].some(({ from }) => from !== undefined && isMovable(from)));
    known.set(node, answer);
    return answer;
  };
  return ways.flatMap((_, node) =>
    node < count && isMovable(node) ? [node] : [],
  );
}
