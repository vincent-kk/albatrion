import { interpret } from '../../../../behaviors';
import type { SchemaTypeName } from '../../../../blueprint';
import { foldAllowedTypes } from '../../../../utils/nodeIdentity/foldAllowedTypes';
import type { ModelValue } from '../../../types/modelData';

/**
 * Interpret a model source using the shared scalar conversion table.
 * @param value - Raw source in the model domain
 * @param types - Selected accepted types
 * @returns The native reading or the retained raw value if no unique conversion applies
 */
export const interpretValue = (
  value: ModelValue,
  types: readonly SchemaTypeName[],
): ModelValue => {
  const interpreted = interpret(value, {
    kinds: types.filter((type) => type !== 'null'),
    mask: foldAllowedTypes(types),
    isNullable: types.includes('null'),
  });
  return typeof interpreted === 'boolean' ||
    typeof interpreted === 'number' ||
    typeof interpreted === 'string'
    ? interpreted
    : value;
};
