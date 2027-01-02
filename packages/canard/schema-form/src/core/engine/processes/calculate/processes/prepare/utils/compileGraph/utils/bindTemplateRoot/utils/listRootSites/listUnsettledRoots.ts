import type { CompileUnit } from '../../../../../../types/compileUnit';
import type { RootSite } from '../../../../../../types/templatePlace';

/**
 * List the declarations of the enclosing unit whose order among those that some sites extend conditions can change: those of a
 * group from which several come, unless all of them are fixed, and all of them beside one below the root that conditions move.
 * @param sites - The declarations a place brings.
 * @param unit - The enclosing unit.
 */
export function listUnsettledRoots(
  sites: readonly RootSite[],
  { order: { groups, isFixed }, headCount }: Pick<CompileUnit, 'order' | 'headCount'>,
): ReadonlySet<number> {
  const roots = [...new Set(sites.map(({ standing }) => standing.root))];
  if (roots.length < 2) return new Set();
  if (roots.some((root) => root >= headCount && !isFixed[root]))
    return new Set(roots);
  return new Set(
    roots.filter(
      (root) =>
        root >= 0 &&
        root < headCount &&
        roots.some((other) => other !== root && groups[other] === groups[root]) &&
        roots.some((other) => groups[other] === groups[root] && !isFixed[other]),
    ),
  );
}
