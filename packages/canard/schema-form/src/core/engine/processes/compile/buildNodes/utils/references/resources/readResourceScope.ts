import {
  JSONPointer as $,
  resolvePointer,
} from '@/schema-form/helpers/jsonPointer';

import type {
  SchemaResource,
  SchemaResourceIndex,
} from '../../../../../../structures/blueprint';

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
    prefix !== $.Fragment && prefix !== $.Root;
    prefix = resolvePointer(prefix, $.Parent)
  ) {
    const resource = index.registrations.get(prefix);
    if (resource) return resource;
  }
  return index.root;
};
