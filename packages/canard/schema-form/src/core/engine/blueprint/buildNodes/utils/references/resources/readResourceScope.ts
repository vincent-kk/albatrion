import { JSONPointer, resolvePointer } from '@/schema-form/helpers/jsonPointer';

import type {
  SchemaResource,
  SchemaResourceIndex,
} from '../../../../types/references';

/**
 * Read the resource that lexically encloses a canonical document position.
 * @param index - Registrations from the authored document.
 * @param schemaPath - Canonical fragment pointer, including for unindexed data positions.
 * @returns The nearest registered prefix, or the root resource when there is none.
 */
export const readResourceScope = (
  index: SchemaResourceIndex,
  schemaPath: string,
): SchemaResource => {
  for (
    let prefix = schemaPath;
    prefix !== JSONPointer.Fragment && prefix !== JSONPointer.Root;
    prefix = resolvePointer(prefix, JSONPointer.Parent)
  ) {
    const resource = index.registrations.get(prefix);
    if (resource) return resource;
  }
  return index.root;
};
