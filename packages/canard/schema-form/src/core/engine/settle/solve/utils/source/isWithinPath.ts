import type { FieldPath } from '../../../types/address';

/**
 * Compare path ancestry without conflating string keys and numeric positions.
 * @param ancestor - Candidate scope or ancestor tokens
 * @param path - Concrete address of the field
 * @returns Whether the path equals or is within that scope
 */
export const isWithinPath = (ancestor: FieldPath, path: FieldPath): boolean =>
  ancestor.length <= path.length &&
  ancestor.every((token, index) => token === path[index]);
