import { isArray } from '@winglet/common-utils/filter';

import { ownedSchemaValues } from '../../../../../foundations/utils/cache/valueMemos';
import type { EffectiveSchema } from '../../../../../structures/blueprint';

/**
 * Protect producer-owned public values once at the end of one schema merge.
 * @param result - Fresh completed envelope; its authored descendants are never traversed.
 * @returns Identical envelope, with public owned values frozen in either mode.
 */
export const freezeEffectiveSchema = (
  result: EffectiveSchema,
): EffectiveSchema => {
  const schema = result.schema;
  if (typeof schema === 'object') {
    const allOf = schema.allOf;
    freezeOwned(schema.required);
    freezeOwned(allOf);
    freezeOwned(schema.enum);
    freezeOwned(schema.controls);
    freezeOwned(schema.options);
    freezeOwned(schema.presentation);
    freezeOwned(schema.type);
    if (isArray(allOf)) for (const clause of allOf) freezeOwned(clause);
    Object.freeze(schema);
  }
  if (process.env.NODE_ENV !== 'production') Object.freeze(result);
  return result;
};

/**
 * Freeze one value when this merge produced it, and release its ownership mark.
 * @param value - A value of the merged schema; authored values carry no mark and stay as they are.
 */
const freezeOwned = (value: unknown): void => {
  if (value && typeof value === 'object' && ownedSchemaValues.delete(value))
    Object.freeze(value);
};
