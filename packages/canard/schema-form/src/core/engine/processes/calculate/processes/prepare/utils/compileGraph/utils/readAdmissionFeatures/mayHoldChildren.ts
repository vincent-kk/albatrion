import {
  SCHEMA_TYPE_ARRAY,
  SCHEMA_TYPE_OBJECT,
} from '@/schema-form/constants/jsonSchemaTypes';

import type { EdgeInput } from '../../../../../../structures/contract/types/graphInput';

/**
 * Tell whether some declaration of a binding lets it be an object or a list. The kinds the compiler solves are among
 * those of the shape and of the declarations, so a binding with neither compiles to a leaf.
 * @param edge - The binding.
 * @returns Whether its layout can be bound.
 */
export function mayHoldChildren({ shape, contributions }: EdgeInput): boolean {
  if (
    shape.kinds.includes(SCHEMA_TYPE_OBJECT) ||
    shape.kinds.includes(SCHEMA_TYPE_ARRAY)
  )
    return true;
  for (const { kinds } of contributions)
    if (
      kinds?.names.includes(SCHEMA_TYPE_OBJECT) ||
      kinds?.names.includes(SCHEMA_TYPE_ARRAY)
    )
      return true;
  return false;
}
