// Frozen from 5d8267fd8 for the independent Solve oracle.
import { readAcceptedValue } from '../../../../../../../behaviors/index';
import type { SchemaTypeName } from '../../../../../../../blueprint/index';
import type { ModelValue } from '../../../../../../types/modelData';

/**
 * Interpret a model source using the shared scalar conversion table.
 * @param value - Raw source in the model domain
 * @param types - Selected accepted types
 * @returns The accepted local reading, or undefined if the source is rejected
 */
export const interpretValue = (
  value: ModelValue,
  types: readonly SchemaTypeName[],
): ModelValue => readAcceptedValue(value, types);
