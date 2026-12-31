import { NODE_TYPE_UNION } from '@/schema-form/constants/fieldNodeTypes';

import { SCHEMA_TYPE_ARRAY } from '@/schema-form/constants/jsonSchemaTypes';

import { K_ARRAY, K_NULL, K_OBJECT, KIND_BITS } from '../../../../../structures/contract/utils/kinds/kindBits';
import type { FieldKindBits } from '../../../types/fieldKinds';
import type { Kind } from '../../../../../structures/contract/types/graphInput';
import {
  REFUSAL_NO_TYPE,
} from '../../../constants/compileRefusal';

/**
 * Read the accepted kinds and their node type bits. Refuses, by name, no kind at all and a container mixed with
 * another type.
 * @param kinds - The solved kinds.
 * @param containerRoutes - Whether one node can be an object or a list by its source (`Admission.isUnconditional`).
 * @returns The kind bits, or the short name of the unsupported kinds.
 */
export function readKindBits(kinds: readonly Kind[], containerRoutes = false): FieldKindBits | string {
  let mask = 0;
  for (const kind of kinds) mask |= KIND_BITS[kind];
  const rest = mask & ~K_NULL || mask;
  if (rest === 0) return REFUSAL_NO_TYPE;
  const isMixed = (rest & (rest - 1)) !== 0;
  if (isMixed && (rest & (K_OBJECT | K_ARRAY)) !== 0 && !(containerRoutes && rest === (K_OBJECT | K_ARRAY))) return rest & K_ARRAY ? SCHEMA_TYPE_ARRAY : NODE_TYPE_UNION;
  return { mask, rest };
}
