import type { ProjectedField } from '../../types/projectedField';

/**
 * Keep one position binding when an item has several independent candidate folds.
 * @param children - Direct candidate readings of an array or object
 * @returns The live, installed, or first authored candidate at each array position
 */
export const preferredArrayAllocations = (
  children: readonly ProjectedField[],
): ReadonlyMap<number, ProjectedField> => {
  const positions = new Map<number, ProjectedField>();
  for (const child of children) {
    const index = child.source.path.at(-1);
    if (typeof index !== 'number') continue;
    const current = positions.get(index);
    if (
      !current ||
      (!current.isLive && child.isLive) ||
      (!current.isLive &&
        current.source.instance === undefined &&
        child.source.instance !== undefined)
    )
      positions.set(index, child);
  }
  return positions;
};
