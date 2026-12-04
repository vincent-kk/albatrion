import type { ProjectedField } from '../../types/projectedField';
import { hasTrailingMask } from '../projection/discovery/hasTrailingMask';
import { visitDiscoveryFrontier } from '../projection/discovery/visitDiscoveryFrontier';

/**
 * Find arrays that can mask positions using their selected trailing projection.
 * @param root - Provisional tree, including templates with undecided options
 * @returns Concrete array host pointers with a potentially enabled suffix mask
 */
export const collectTrimmedArrays = (
  root: ProjectedField,
): readonly string[] => {
  const hosts = new Set<string>();
  for (const field of visitDiscoveryFrontier(root, 'trimmed'))
    if (hasTrailingMask(field)) hosts.add(field.pointer);
  return [...hosts];
};
