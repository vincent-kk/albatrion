import type {
  RootWay,
  TemplateOrder,
} from '../../../../../../types/templatePlace';

/**
 * List the root declarations of the enclosing template whose order among some ways to a template conditions can change: those of
 * a group from which several come, unless all of them are fixed.
 * @param ways - The ways.
 * @param above - The order of the root declarations of the enclosing template.
 */
export function listUnsettledRoots(
  ways: readonly RootWay[],
  above: TemplateOrder | undefined,
): ReadonlySet<number> {
  const unsettled = new Set<number>();
  if (!above) return unsettled;
  const { groups, isFixed } = above;
  const byGroup = groups.map((): Set<number> => new Set());
  for (const { standing } of ways)
    if (standing.root >= 0) byGroup[groups[standing.root]]?.add(standing.root);
  for (const roots of byGroup)
    if (roots.size > 1 && [...roots].some((root) => !isFixed[root]))
      for (const root of roots) unsettled.add(root);
  return unsettled;
}
