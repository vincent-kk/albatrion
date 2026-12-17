import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';

import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import { K_ARRAY, K_NULL, K_OBJECT, KIND_BITS } from '../../../../../structures/contract/utils/kinds/kindBits';
import type { FieldKindBits } from '../../../types/fieldKinds';
import type { Kind } from '../../../../../structures/contract/types/graphInput';
import {
  REFUSAL_NO_TYPE,
  REFUSAL_NULLABLE_ARRAY,
  REFUSAL_NULLABLE_OBJECT,
} from '../../../constants/compileRefusal';

/**
 * Read the accepted kinds and their node type bits (MODEL 112). Refuses, by name, combinations outside the
 * compiled scope.
 * @param kinds - The solved kinds.
 * @param containerRoutes - Whether the root supports nullable and distinct object and array routes.
 * @returns The kind bits, or the short name of the unsupported kinds.
 */
export function readKindBits(kinds: readonly Kind[], containerRoutes = false): FieldKindBits | string {
  let mask = 0;
  for (const kind of kinds) mask |= KIND_BITS[kind];
  const rest = mask & ~K_NULL || mask;
  if (rest === 0) return REFUSAL_NO_TYPE;
  if ((rest & (rest - 1)) !== 0 && (!containerRoutes || rest !== (K_OBJECT | K_ARRAY))) return rest & K_ARRAY ? SCHEMA_TYPE_ARRAY : NODE_TYPE_UNION;
  if (rest === K_ARRAY && mask !== rest && !containerRoutes) return REFUSAL_NULLABLE_ARRAY;
  if (rest === K_OBJECT && mask !== rest && !containerRoutes) return REFUSAL_NULLABLE_OBJECT;
  return { mask, rest };
}
