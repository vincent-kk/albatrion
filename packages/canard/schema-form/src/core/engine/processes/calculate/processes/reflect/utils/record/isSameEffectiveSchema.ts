import { equals } from '@winglet/common-utils/object';

import type { EffectiveSchema } from '../../../../../../structures/blueprint';

/**
 * Whether two effective-schema records carry the same schema.
 * Distinct merge inputs can yield equal schemas, so delivery compares their content.
 * @param current - Schema the child holds from its last actual selection
 * @param next - Schema the current publication merged for the child
 * @returns Whether the two records carry the same schema; the deep comparison runs only when identities differ
 */
export const isSameEffectiveSchema = (
  current: EffectiveSchema,
  next: EffectiveSchema,
): boolean =>
  current === next ||
  (current.hasTypeConflict === next.hasTypeConflict &&
    equals(current.schema, next.schema));
