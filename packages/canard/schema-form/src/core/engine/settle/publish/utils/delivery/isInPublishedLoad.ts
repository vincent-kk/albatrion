import { isDescendantPath } from '@/schema-form/helpers/jsonPointer';

import type { FieldNodeRecord, Publication } from '../../../../record';

/**
 * Check whether a published path belongs to a load in this edge.
 * @param context - Captured load scopes in the public delivery.
 * @param path - Canonical address of the surviving record.
 * @returns True for the scope or any descendant.
 */
export function isInPublishedLoad<Self extends FieldNodeRecord<Self>>(
  context: Publication<Self>,
  path: string,
): boolean {
  for (const scope of context.loadScopes)
    if (!scope.isDetached && (scope.path === path || isDescendantPath(path, scope.path)))
      return true;
  return false;
}
