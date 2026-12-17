import type {
  ContributionInput,
  EdgeInput,
  Kind,
} from '../../../../../structures/contract/types/graphInput';

/**
 * The strategy rule. A virtual group is a branch. Otherwise the votes count only when the deciding kinds can hold
 * children: the first typed facet's `kinds.branchable`, or with no typed facet one non-null kind that is `object`
 * or `array`, or several non-null kinds with the anchor's separate union routes. Any `branch` vote decides branch,
 * else any `terminal` vote decides terminal, else branch; kinds that cannot hold children are terminal.
 * @param anchor - The first live candidate edge
 * @param facets - The schema facets in total order
 * @param firstTyped - The first facet that states kinds
 * @param kinds - The solved kinds
 * @returns The strategy
 */
export function solveStrategy(
  anchor: EdgeInput,
  facets: readonly ContributionInput[],
  firstTyped: ContributionInput | undefined,
  kinds: readonly Kind[],
): 'branch' | 'terminal' {
  if (anchor.kind === 'virtual') return 'branch';
  const nonNull = kinds.filter((kind) => kind !== 'null');
  const branchable = firstTyped?.kinds
    ? firstTyped.kinds.branchable
    : nonNull.length === 1 ? nonNull[0] === 'object' || nonNull[0] === 'array' : nonNull.length > 1 && anchor.shape.separateUnionRoutes;
  if (!branchable) return 'terminal';
  if (facets.some(({ strategy }) => strategy === 'branch')) return 'branch';
  return facets.some(({ strategy }) => strategy === 'terminal') ? 'terminal' : 'branch';
}
