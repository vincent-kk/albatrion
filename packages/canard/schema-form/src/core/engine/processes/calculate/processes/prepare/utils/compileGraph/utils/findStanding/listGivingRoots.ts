import type { CompileUnit } from '../../../../types/compileUnit';

/**
 * List the indexes at which declarations are noted once more for their children.
 * @param unit - The unit.
 */
export const listGivingRoots = ({
  givingRoots,
}: Pick<CompileUnit, 'givingRoots'>): ReadonlySet<number> =>
  new Set(
    [...givingRoots.values()].flatMap(({ object, array }) =>
      [object, array].flatMap((root) => root ?? []),
    ),
  );
