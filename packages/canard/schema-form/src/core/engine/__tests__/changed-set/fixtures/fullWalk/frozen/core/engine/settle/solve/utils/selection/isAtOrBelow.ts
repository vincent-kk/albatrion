// Frozen for judge W from src/core/engine/settle/solve/utils/selection/isAtOrBelow.ts at 544b08ba1.
import { isDescendantPath } from '../../../../../../helpers/jsonPointer/utils/isDescendantPath';

/**
 * Compare two canonical pointers for prefix ancestry by token.
 * @param ancestor - Candidate ancestor, empty for the root
 * @param path - Current canonical data pointer
 * @returns Whether the path equals or descends from the ancestor
 */
export const isAtOrBelow = (ancestor: string, path: string): boolean =>
  ancestor === path || isDescendantPath(path, ancestor);
