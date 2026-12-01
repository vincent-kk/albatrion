import type { BlueprintChildEntry } from '../../../blueprint';
import { foldAllowedTypes } from '../../../utils/nodeIdentity/foldAllowedTypes';

/**
 * Distinguish storage folds from repeated declarations of the same item kind.
 * @param entries - Authored candidates that reach an array position
 * @returns True when that position has more than one source kind
 */
export function hasItemKindFolds(
  entries: readonly BlueprintChildEntry[],
): boolean {
  if (entries.length < 2) return false;
  const first = foldAllowedTypes(entries[0].node.schemaType);
  return entries.some(
    ({ node }) => foldAllowedTypes(node.schemaType) !== first,
  );
}
