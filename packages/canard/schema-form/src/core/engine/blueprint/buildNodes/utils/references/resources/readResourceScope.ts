import { JSONPointer } from '@/schema-form/helpers/jsonPointer';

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
  let prefix = schemaPath;
  for (
    let separator = prefix.lastIndexOf(JSONPointer.Separator);
    separator !== -1;
    separator = prefix.lastIndexOf(JSONPointer.Separator)
  ) {
    const resource = index.registrations.get(prefix);
    if (resource) return resource;
    prefix = prefix.slice(0, separator);
  }
  return index.root;
};
