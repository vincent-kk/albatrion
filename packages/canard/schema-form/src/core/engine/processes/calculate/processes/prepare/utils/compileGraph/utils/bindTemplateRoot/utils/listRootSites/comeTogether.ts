import type { RootWay } from '../../../../../../types/templatePlace';

/**
 * Tell whether the last way that applies has one index for all of some declarations, wherever they apply. That holds where their
 * ways at each index share some conditions, and each declaration adds the same ones of its own at every index.
 * @param declarations - The ways at which each declaration can stand, in the order in which they count.
 */
export function comeTogether(
  declarations: readonly (readonly RootWay[])[],
): boolean {
  const [first, ...others] = declarations;
  if (others.some(({ length }) => length !== first.length)) return false;
  const shared = first.map(({ conditionNames }, index) =>
    conditionNames.filter((name) =>
      others.every((ways) => ways[index].conditionNames.includes(name)),
    ),
  );
  return declarations.every((ways) => {
    const added = new Set(
      ways.flatMap(({ conditionNames }, index) =>
        conditionNames.filter((name) => !shared[index].includes(name)),
      ),
    );
    return ways.every(({ conditionNames }) =>
      [...added].every((name) => conditionNames.includes(name)),
    );
  });
}
