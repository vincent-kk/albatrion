import { isArray } from '@winglet/common-utils/filter';

import { FormErrorCode, SchemaFormError } from '@/schema-form/errors';
import type { FieldNodeRecord } from '../../../../record';

/**
 * Reject a caller's invalid virtual tuple before any settlement state changes.
 * @param node - Virtual target with its ordered reference fields
 * @param input - Original caller value
 * @returns Nothing when the caller supplied a valid virtual shape
 */
export const assertVirtualWriteShape = <Self extends FieldNodeRecord<Self>>(
  node: Self,
  input: unknown,
): void => {
  const fields = node.blueprintNode.fields ?? [];
  if (
    input !== undefined &&
    (!isArray(input) || input.length !== fields.length)
  )
    throw new SchemaFormError(
      FormErrorCode.InvalidVirtualNodeValues,
      `Invalid virtual node values at ${node.path}`,
      { path: node.path, expected: fields.length, received: input },
    );
};
