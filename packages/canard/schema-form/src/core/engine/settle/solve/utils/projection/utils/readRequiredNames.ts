import { isArray } from '@winglet/common-utils/filter';

import type { EffectiveSchema } from '../../../../../blueprint';

/**
 * Read the property names a container requires of its children: the one source of a child's
 * required mark. A projection reads them from the container's selected effective schema, and a
 * reopened container from its published reading's effective schema.
 * @param effective - Effective schema merged from the container's selected declarations
 * @param isObjectBranch - Whether the container binds its children as an object branch; only an
 * object branch gives its children requirement names
 * @returns The schema's `required` list, or absent for any other container or a schema without one
 */
export function readRequiredNames(
  effective: EffectiveSchema,
  isObjectBranch: boolean,
): readonly unknown[] | undefined {
  const { schema } = effective;
  return isObjectBranch && typeof schema === 'object' && isArray(schema.required)
    ? schema.required : undefined;
}
