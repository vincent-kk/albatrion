// Frozen from 5d8267fd8 for the independent Solve oracle.
import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

/**
 * Compare two canonical pointers for prefix ancestry by token.
 * @param ancestor - Candidate ancestor, empty for the root
 * @param path - Current canonical data pointer
 * @returns Whether the path equals or descends from the ancestor
 */
export const isAtOrBelow = (ancestor: string, path: string): boolean =>
  ancestor === path || isDescendantPath(path, ancestor);
